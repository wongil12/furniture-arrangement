#!/usr/bin/env bash

set -euo pipefail

required_variables=(
  BROWSER_MATRIX
  CHROME_CURRENT
  CHROME_PREVIOUS
  EDGE_CURRENT
  EDGE_PREVIOUS
  FIREFOX_CURRENT
  FIREFOX_PREVIOUS
  SAFARI_CURRENT
  SAFARI_PREVIOUS
)

for variable_name in "${required_variables[@]}"; do
  if [[ -z "${!variable_name:-}" ]]; then
    echo "Missing required browser pin: ${variable_name}" >&2
    exit 1
  fi
done

expected_matrix="chrome=${CHROME_CURRENT},${CHROME_PREVIOUS};edge=${EDGE_CURRENT},${EDGE_PREVIOUS};firefox=${FIREFOX_CURRENT},${FIREFOX_PREVIOUS};safari=${SAFARI_CURRENT},${SAFARI_PREVIOUS}"
if [[ "${BROWSER_MATRIX}" != "${expected_matrix}" ]]; then
  echo "BROWSER_MATRIX does not match its exact component pins" >&2
  exit 1
fi

matrix_file="workspace/tasks/TASK-20260807-006-workspace-ci-scaffold/artifacts/TOOLCHAIN_MATRIX.md"
grep -F '| Chrome desktop (Windows) |' "${matrix_file}" | grep -F "${CHROME_CURRENT}" | grep -F "${CHROME_PREVIOUS}" >/dev/null
grep -F '| Microsoft Edge |' "${matrix_file}" | grep -F "${EDGE_CURRENT}" | grep -F "${EDGE_PREVIOUS}" >/dev/null
grep -F '| Firefox desktop |' "${matrix_file}" | grep -F "${FIREFOX_CURRENT}" | grep -F "${FIREFOX_PREVIOUS}" >/dev/null
grep -F '| Safari |' "${matrix_file}" | grep -F "${SAFARI_CURRENT}" | grep -F "${SAFARI_PREVIOUS}" >/dev/null

browser_check_dir="$(mktemp -d)"
trap 'rm -rf -- "${browser_check_dir}"' EXIT

fetch_json() {
  local source_url="$1"
  local destination="$2"
  curl \
    --fail \
    --silent \
    --show-error \
    --location \
    --connect-timeout 5 \
    --max-time 20 \
    --retry 2 \
    --retry-delay 1 \
    --retry-max-time 25 \
    "${source_url}" \
    --output "${destination}"
}

version_major() {
  local version="$1"
  if [[ ! "${version}" =~ ^[0-9]+\.[0-9]+(\.[0-9]+){0,2}$ ]]; then
    return 1
  fi
  printf '%s\n' "${version%%.*}"
}

version_minor() {
  local version="$1"
  local remainder
  if [[ ! "${version}" =~ ^[0-9]+\.[0-9]+$ ]]; then
    return 1
  fi
  remainder="${version#*.}"
  printf '%s\n' "${remainder}"
}

pair_is_valid() {
  local mode="$1"
  local pinned_current="$2"
  local pinned_previous="$3"
  local source_current="$4"
  local source_previous="$5"
  local current_major previous_major current_minor previous_minor

  current_major="$(version_major "${source_current}")" || return 1
  previous_major="$(version_major "${source_previous}")" || return 1
  version_major "${pinned_current}" >/dev/null || return 1
  version_major "${pinned_previous}" >/dev/null || return 1
  [[ "${source_current}" != "${source_previous}" ]] || return 1

  case "${mode}" in
    adjacent-major)
      (( 10#${current_major} > 10#${previous_major} )) || return 1
      (( 10#${current_major} == 10#${previous_major} + 1 )) || return 1
      ;;
    adjacent-minor)
      [[ "${current_major}" == "${previous_major}" ]] || return 1
      current_minor="$(version_minor "${source_current}")" || return 1
      previous_minor="$(version_minor "${source_previous}")" || return 1
      (( 10#${current_minor} > 10#${previous_minor} )) || return 1
      (( 10#${current_minor} == 10#${previous_minor} + 1 )) || return 1
      ;;
    *)
      return 1
      ;;
  esac

  [[ "${pinned_current}" == "${source_current}" ]] || return 1
  [[ "${pinned_previous}" == "${source_previous}" ]] || return 1
}

assert_source_pair() {
  local browser_name="$1"
  local mode="$2"
  local pinned_current="$3"
  local pinned_previous="$4"
  local source_current="$5"
  local source_previous="$6"

  if ! pair_is_valid \
    "${mode}" \
    "${pinned_current}" \
    "${pinned_previous}" \
    "${source_current}" \
    "${source_previous}"; then
    echo "${browser_name} source drift or invalid release order: pins ${pinned_current},${pinned_previous}; official source ${source_current},${source_previous}" >&2
    exit 1
  fi
}

expect_pair_rejection() {
  local fixture_name="$1"
  shift
  if pair_is_valid "$@"; then
    echo "Browser pair regression fixture unexpectedly passed: ${fixture_name}" >&2
    exit 1
  fi
}

run_pair_regression_fixtures() {
  expect_pair_rejection \
    'next stable major must invalidate stale pins' \
    adjacent-major '151.0.1' '150.0.1' '152.0.1' '151.0.2'
  expect_pair_rejection \
    'reversed pin order must fail' \
    adjacent-major '150.0.1' '151.0.2' '151.0.2' '150.0.1'
  expect_pair_rejection \
    'previous mismatch must fail' \
    adjacent-major '151.0.2' '149.0.9' '151.0.2' '150.0.1'
  expect_pair_rejection \
    'duplicate source pair must fail closed' \
    adjacent-major '151.0.2' '150.0.1' '151.0.2' '151.0.2'
  expect_pair_rejection \
    'malformed source schema must fail closed' \
    adjacent-major '151.0.2' '150.0.1' '' '150.0.1'
}

run_pair_regression_fixtures

fetch_json \
  "https://chromiumdash.appspot.com/fetch_releases?channel=Stable&platform=Windows&num=100" \
  "${browser_check_dir}/chrome.json"
fetch_json \
  "https://edgeupdates.microsoft.com/api/products?view=enterprise" \
  "${browser_check_dir}/edge.json"
fetch_json \
  "https://product-details.mozilla.org/1.0/firefox_versions.json" \
  "${browser_check_dir}/firefox-versions.json"
fetch_json \
  "https://product-details.mozilla.org/1.0/firefox_history_stability_releases.json" \
  "${browser_check_dir}/firefox-history.json"
fetch_json \
  "https://developer.apple.com/tutorials/data/documentation/safari-release-notes.json" \
  "${browser_check_dir}/safari.json"

chrome_pair="$(jq -er '
  def parse_records:
    map({
      major: .milestone,
      version: .version,
      parts: (.version | split(".") | map(tonumber))
    });
  def latest_adjacent_pair:
    group_by(.major)
    | map({major: .[0].major, latest: (max_by(.parts).version)})
    | sort_by(.major) | reverse
    | if length < 2 then error("fewer than two stable Chrome major lines") else .[0:2] end
    | if .[0].major != (.[1].major + 1) then error("Chrome stable major lines are not adjacent") else . end
    | [.[0].latest, .[1].latest] | @tsv;
  if type != "array" or length == 0 then
    error("Chrome release history is empty or not an array")
  elif any(.[];
    (.channel != "Stable") or
    (.platform != "Windows") or
    ((.milestone | type) != "number") or
    ((.version | type) != "string") or
    ((.version | test("^[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+$") | not))) then
    error("Chrome release history schema is invalid")
  else
    parse_records
    | if any(.[]; .major != (.parts[0])) then error("Chrome milestone/version mismatch") else . end
    | if (map(.version) | length) != (map(.version) | unique | length) then error("duplicate Chrome release version") else . end
    | latest_adjacent_pair
  end
' "${browser_check_dir}/chrome.json")"
IFS=$'\t' read -r chrome_current_actual chrome_previous_actual <<< "${chrome_pair}"

edge_pair="$(jq -er '
  def latest_adjacent_pair:
    group_by(.major)
    | map({major: .[0].major, latest: (max_by(.parts).version)})
    | sort_by(.major) | reverse
    | if length < 2 then error("fewer than two stable Edge major lines") else .[0:2] end
    | if .[0].major != (.[1].major + 1) then error("Edge stable major lines are not adjacent") else . end
    | [.[0].latest, .[1].latest] | @tsv;
  if type != "array" or length == 0 then
    error("Edge product history is empty or not an array")
  else
    [ .[] | select(.Product == "Stable") ] as $stable_products
    | if ($stable_products | length) != 1 then error("Edge Stable product is missing or duplicated") else $stable_products[0] end
    | if (.Releases | type) != "array" or (.Releases | length) == 0 then error("Edge Stable release history is empty") else .Releases end
    | [ .[] | select(.Platform == "Windows" and .Architecture == "x64") ]
    | if length == 0 then error("Edge Windows x64 release history is empty") else . end
    | if any(.[];
      ((.ProductVersion | type) != "string") or
      ((.ProductVersion | test("^[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+$") | not))) then
      error("Edge release history schema is invalid")
    else . end
    | map({
      version: .ProductVersion,
      parts: (.ProductVersion | split(".") | map(tonumber)),
      major: (.ProductVersion | split(".")[0] | tonumber)
    })
    | if (map(.version) | length) != (map(.version) | unique | length) then error("duplicate Edge release version") else . end
    | latest_adjacent_pair
  end
' "${browser_check_dir}/edge.json")"
IFS=$'\t' read -r edge_current_actual edge_previous_actual <<< "${edge_pair}"

firefox_pair="$(jq -er '
  def latest_adjacent_pair:
    group_by(.major)
    | map({major: .[0].major, latest: (max_by(.parts).version)})
    | sort_by(.major) | reverse
    | if length < 2 then error("fewer than two stable Firefox major lines") else .[0:2] end
    | if .[0].major != (.[1].major + 1) then error("Firefox stable major lines are not adjacent") else . end
    | [.[0].latest, .[1].latest] | @tsv;
  if type != "object" or length == 0 then
    error("Firefox stability history is empty or not an object")
  elif any(to_entries[];
    ((.key | type) != "string") or
    ((.key | test("^[0-9]+(\\.[0-9]+){1,3}$") | not)) or
    ((.value | type) != "string")) then
    error("Firefox stability history schema is invalid")
  else
    [ to_entries[]
      | {
        version: .key,
        parts: (.key | split(".") | map(tonumber)),
        major: (.key | split(".")[0] | tonumber)
      }
    ]
    | if length == 0 then error("Firefox stability history has no valid releases") else . end
    | if (map(.version) | length) != (map(.version) | unique | length) then error("duplicate Firefox release version") else . end
    | latest_adjacent_pair
  end
' "${browser_check_dir}/firefox-history.json")"
IFS=$'\t' read -r firefox_current_actual firefox_previous_actual <<< "${firefox_pair}"

firefox_channel_current="$(jq -er '
  if type == "object" and
    (.LATEST_FIREFOX_VERSION | type) == "string" and
    (.LATEST_FIREFOX_VERSION | test("^[0-9]+\\.[0-9]+(\\.[0-9]+)?$"))
  then .LATEST_FIREFOX_VERSION
  else error("Firefox current channel schema is invalid")
  end
' "${browser_check_dir}/firefox-versions.json")"
if [[ "${firefox_channel_current}" != "${firefox_current_actual}" ]]; then
  echo "Firefox current channel/history mismatch: ${firefox_channel_current} vs ${firefox_current_actual}" >&2
  exit 1
fi

safari_pair="$(jq -er '
  if type != "object" or (.topicSections | type) != "array" or (.references | type) != "object" then
    error("Safari release notes schema is invalid")
  else
    . as $document
    | [ .topicSections[] | select(.title == "Version 26") ]
    | if length != 1 then error("Safari Version 26 section is missing or duplicated") else .[0] end
    | if (.identifiers | type) != "array" or (.identifiers | length) < 2 then error("Safari release history has fewer than two entries") else .identifiers[0:2] end
    | if (unique | length) != 2 then error("duplicate Safari release identifier") else . end
    | map(
      . as $identifier
      | $document.references[$identifier]
      | if type != "object" or (.title | type) != "string" then error("Safari release reference schema is invalid") else .title end
      | capture("^Safari (?<version>[0-9]+\\.[0-9]+) Release Notes$").version
    )
    | if (unique | length) != 2 then error("duplicate Safari release version") else . end
    | @tsv
  end
' "${browser_check_dir}/safari.json")"
IFS=$'\t' read -r safari_current_actual safari_previous_actual <<< "${safari_pair}"

assert_source_pair 'Chrome' adjacent-major "${CHROME_CURRENT}" "${CHROME_PREVIOUS}" "${chrome_current_actual}" "${chrome_previous_actual}"
assert_source_pair 'Edge' adjacent-major "${EDGE_CURRENT}" "${EDGE_PREVIOUS}" "${edge_current_actual}" "${edge_previous_actual}"
assert_source_pair 'Firefox' adjacent-major "${FIREFOX_CURRENT}" "${FIREFOX_PREVIOUS}" "${firefox_current_actual}" "${firefox_previous_actual}"
assert_source_pair 'Safari' adjacent-minor "${SAFARI_CURRENT}" "${SAFARI_PREVIOUS}" "${safari_current_actual}" "${safari_previous_actual}"

printf '%s\n' \
  "BROWSER_SOURCE_DRIFT_OK" \
  "chrome=${chrome_current_actual},${chrome_previous_actual}" \
  "edge=${edge_current_actual},${edge_previous_actual}" \
  "firefox=${firefox_current_actual},${firefox_previous_actual}" \
  "safari=${safari_current_actual},${safari_previous_actual}"
