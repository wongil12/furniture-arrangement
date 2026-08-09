# MVP Backend 테스트 계약

- 대상: `DOMAIN_MODEL.md`, `API_CONTRACT.md`, `AUTHORIZATION_MATRIX.md`, `SAFETY_OPERATIONS.md`
- 목적: 구현 언어/프레임워크와 무관하게 Reviewer가 요구사항별 증거를 재현할 수 있게 한다.

## 1. 테스트 계층과 완료 증거

| 계층 | 대상 | 필수 증거 |
|---|---|---|
| Unit | geometry, text, hash, state predicate, cursor | 테스트 이름/fixture ID/통과 로그 |
| Property/fuzz | 충돌·canonicalization·멱등 hash | seed, 반복 수, 최소 반례 |
| DB integration | FK/unique/check/immutable, transaction, race | 실제 DB 버전, migration hash, 동시 실행 결과 |
| API integration | status/body/header/auth/idempotency | endpoint별 request/response snapshot |
| Security | IDOR, CSRF, proxy spoof, secret/log redaction | 공격 case와 안전한 결과 |
| E2E | F1~F5 핵심 흐름 | 제품 E2E-01~11 매핑 |
| Load | P0 server latency/error budget | 환경, dataset, traffic profile, p50/p95/p99 |
| Migration | forward/rollback/compatibility | backup/restore, 구/신 코드 호환 결과 |

실제 이메일, 주소, raw IP, 운영 secret을 fixture에 사용하지 않는다. 시간, UUID, rate-limit clock은 테스트에서 제어 가능해야 한다.

## 2. 요구사항 추적

| 요구사항 | Backend 증거 |
|---|---|
| FR-01/NFR-02 | AUTH-01~12 |
| FR-02/06/12 | DRAFT-01~17, TX-01~05, IDEM-01~10 |
| FR-03~05/NFR-01 | GEO-V1-01~19, HASH-01~04 |
| FR-07~10 | PUB-01~12, PROP-01~12 |
| FR-11 | CMP-01~08 |
| FR-15/NFR-06 | SAFE-01~32, PROXY-01~21 |
| FR-20 | FDBK-01~18 |
| NFR-04 | OBS-01~08 |
| NFR-07 | VER-01~10 |
| P0 성능 | PERF-01~06 |

## 3. Geometry v1 fixture

모든 fixture는 같은 JSON과 기대 collision checksum을 FE 공유 계약 태스크로 넘긴다.

| ID | 입력 | 기대 |
|---|---|---|
| GEO-V1-01 | 1000×1000 최소 방, 100×100 가구 `(0,0)` | valid, 경계 접촉 허용 |
| GEO-V1-02 | 20000×20000 최대 방, 20 가구 | checked arithmetic, 결정적 valid/invalid |
| GEO-V1-03 | 가구 right/bottom 끝이 방 끝과 같음 | valid |
| GEO-V1-04 | 가구 끝이 방보다 1 mm 큼 | OUT_OF_BOUNDS |
| GEO-V1-05 | 두 가구 변 접촉 | valid |
| GEO-V1-06 | 두 가구 1 mm 면적 교차 | FURNITURE_OVERLAP, 양방향 중복 없는 stable pair |
| GEO-V1-07 | 90/270도 폭·깊이 교환 | 기대 점유 크기/충돌 |
| GEO-V1-08 | TOP 문 offset 0, width 100 | wall range valid |
| GEO-V1-09 | offset+width=wallLength | valid |
| GEO-V1-10 | offset+width=wallLength+1 | field error |
| GEO-V1-11 | 가구가 keep-clear 경계에 접촉 | valid |
| GEO-V1-12 | keep-clear와 1 mm 면적 교차 | STRUCTURE_OVERLAP |
| GEO-V1-13 | 같은 벽 구조 keep-clear 변 접촉 | valid |
| GEO-V1-14 | 같은 wall ID의 두 keep-clear가 1 mm 양의 면적 중첩 | 구조 `STRUCTURE_OVERLAP`, stable structure ID pair |
| GEO-V1-15 | float/NaN/문자열/64-bit 밖 좌표 | 400 또는 422, overflow 없음 |
| GEO-V1-16 | furniture/structure ID 중복 | 422 stable field error |

- GEO-V1-17: TOP/LEFT처럼 다른 wall ID의 keep-clear가 코너에서 양의 면적으로 겹침 → 구조 자체는 valid.
- GEO-V1-18: GEO-V1-17의 keep-clear 합집합에 가구가 1 mm 겹침 → `STRUCTURE_OVERLAP`, 관련 structure ID가 결정적으로 반환됨.
- GEO-V1-19: 다른 벽 keep-clear 또는 같은 벽 keep-clear의 변 접촉 → valid.

오류 배열 순서는 `(code, sourceId, targetId)`로 안정화한다. 구현 내부 map iteration 순서에 의존하지 않는다.

## 4. Geometry version/해시

- VER-01: v1 `version=1,kind=RECTANGLE` decode 성공.
- VER-02: `version=1,kind=ORTHOGONAL_POLYGON` 422.
- VER-03: unknown version 쓰기 422 `UNSUPPORTED_GEOMETRY_VERSION`.
- VER-04: 저장된 unknown version read가 안전한 오류/alert이고 process crash 없음.
- VER-05: 새 decoder 배포 전후 같은 v1 fixture의 geometry hash/충돌/비교 checksum 동일.
- VER-06: `snapshotSchemaVersion`과 geometry version이 request/hash에 모두 반영.
- VER-07: v1 Snapshot을 v2로 UPDATE하려는 repository 호출 거절.
- VER-08: Snapshot response mutation 뒤 원본 DB가 바뀌지 않음.
- VER-09: R4 adapter가 Snapshot을 쓰지 않고 cache key에 profile/renderer version 포함.
- VER-10: direct Snapshot route 후보 전부 404.

HASH-01~04는 JSON key 순서/공백이 다른 동등 입력은 같은 hash, trim 후 같은 text는 같은 hash, 내용/버전/배열 순서의 의미 있는 차이는 다른 hash, Unicode 내용을 임의 NFC/NFD 변환하지 않음을 확인한다.

## 5. Draft/publish

| ID | 시나리오 | 기대 |
|---|---|---|
| DRAFT-01 | 빈 Draft 생성 | 201, ACTIVE revision 0, publishable false |
| DRAFT-02 | incomplete/충돌 document PUT | 200 저장, revision +1, publishable false |
| DRAFT-03 | 최신 expectedRevision PUT | 정확히 한 번 갱신 |
| DRAFT-04 | stale PUT | 409, document/revision 불변 |
| DRAFT-05 | 두 동시 PUT 같은 revision | 하나 200, 하나 409 |
| DRAFT-06 | PUBLISHED PUT | owner도 404 |
| DRAFT-07 | invalid publish | 422, Snapshot/Post/Draft state/idempotent success 없음 |
| DRAFT-08 | valid publish | Snapshot 전체+Post+Draft terminal+audit+idempotency 원자 생성 |
| DRAFT-09 | publish 중 강제 실패 각 지점 | 모든 row rollback, retry 성공 가능 |
| DRAFT-10 | 같은 key publish retry | 최초 201/같은 IDs, 새 Snapshot 없음 |
| DRAFT-11 | PUBLISHED Draft 새 key publish | 200 ALREADY_PUBLISHED, 기존 Post ID |
| DRAFT-12 | publish unique constraint 경쟁 | Post/Snapshot 논리 결과 하나 |
| DRAFT-13 | ACTIVE/PUBLISHED 목록 projection | discriminated DTO 필수 필드, document/Snapshot 없음, N+1 query 없음 |
| DRAFT-14 | A 생성→B 생성→A 저장 | `(updatedAt DESC,id DESC)`로 A→B |
| DRAFT-15 | cursor 첫 page 뒤 아직 안 본 row 갱신 | frozen membership에서 ID 중복/누락 없이 기존 순서, refresh 첫 page에 갱신 row |
| DRAFT-16 | 불완전 ACTIVE 목록 | room null, counts/issueCount/publishable/edit link 정확 |
| DRAFT-17 | PUBLISHED 목록 | Post 제목/publishedAt/URL 정확, 편집 document 없음 |

목록 cursor fixture는 owner/filter binding 변조, 15분 expiry, snapshot membership 정리와 deep page query budget도 검증한다.

publish 성공은 공개 고지 policy version/서버 확인 시각을 Post에 남기고, Comment/Proposal 생성은 같은 값을 Feedback header에 남긴다. 클라이언트의 위조 policy version/시각 필드는 400이다.

TX fault injection은 Snapshot header, child batch, Post, Draft update, idempotency/audit 직전/직후마다 수행한다.

## 6. Proposal/비교

- PROP-01: base Snapshot의 모든 furniture ID 정확히 한 번 → 201.
- PROP-02/03/04: 누락/추가/중복 ID → 422, 어떤 Feedback/Proposal도 없음.
- PROP-05: 다른 Post Snapshot base → 422.
- PROP-06: geometry/structure/furniture definition 필드 주입 → 400/422.
- PROP-07: 충돌 placement → 422 conflicts.
- PROP-08: unchanged + acknowledgement false → 422.
- PROP-09: unchanged + true → 201, comparison allUnchanged.
- PROP-10: 생성 중 parent withdraw race → 201 후 effective 404 또는 생성 404; public orphan 없음.
- PROP-11: Feedback/Proposal/placements/idempotency fault injection → 전부 rollback.
- PROP-12: Proposal/placements UPDATE/DELETE application role 차단.

- CMP-01: moved only.
- CMP-02: rotated only.
- CMP-03: moved+rotated.
- CMP-04: unchanged.
- CMP-05: DB fixture 손상(누락 ID) → safe integrity error + high-severity event.
- CMP-06: base mismatch → same.
- CMP-07: parent/Proposal hidden → 404.
- CMP-08: GET이 DB row/audit를 생성하지 않음.

## 7. Feedback 상태

| ID | 시나리오 | 기대 |
|---|---|---|
| FDBK-01 | Comment 생성 | Feedback OPEN revision 0 + Comment 1:1 |
| FDBK-02 | Proposal 생성 | Feedback OPEN revision 0 + Proposal 1:1 |
| FDBK-03 | subtype 누락/둘 다 | deferred DB guard와 service 모두 commit 거절 |
| FDBK-04 | Post owner OPEN→PLANNED | revision 1, event 하나 |
| FDBK-05 | PLANNED→OPEN/DECLINED 등 모든 전이 | 허용, 매번 event 하나 |
| FDBK-06 | 같은 status, 정확한 revision, 새 key | 200 NO_CHANGE, revision/event 불변 |
| FDBK-07 | stale revision, 같은 desired status | 409 |
| FDBK-08 | 같은 key retry | 같은 result/event ID, event 추가 없음 |
| FDBK-09 | 같은 key 다른 desired status | 409 IDEMPOTENCY_KEY_REUSED |
| FDBK-10 | 두 탭 같은 revision 다른 status | 하나 성공, 하나 409 |
| FDBK-11 | non-Post-owner public target | 403 |
| FDBK-12 | hidden child/parent | 404 |
| FDBK-13 | status와 withdraw/takedown race | partial event 없음, 계약된 200/404 |
| FDBK-14 | public DTO | actor ID/전체 audit 미노출, `POST_AUTHOR`만 표시 |
| FDBK-15 | COMMENT kind에 Proposal 연결 | DB/service 양방향 kind guard 거절 |
| FDBK-16 | PROPOSAL kind에 Comment 연결 | DB/service 양방향 kind guard 거절 |
| FDBK-17 | stale status 409 | current FeedbackView/counts 포함, hidden 전환이면 404 |
| FDBK-18 | status 성공/NO_CHANGE | 같은 응답의 postFeedbackCounts가 effective public 집계와 일치 |

## 8. Idempotency

- IDEM-01: required endpoint에 header 없음/형식 오류 → 400.
- IDEM-02: 같은 principal+operation+key+hash → 최초 status/resource/event.
- IDEM-03: 같은 key 다른 payload → 409.
- IDEM-04: 같은 key 다른 operation → 독립.
- IDEM-05: 같은 key 다른 principal → 독립, 서로의 결과 미노출.
- IDEM-06: replay는 rate limit counter/audit/event를 늘리지 않음.
- IDEM-07: 24시간 전후 fake clock cleanup 동작과 보장 경계 확인.
- IDEM-08: transaction rollback 시 성공 record가 남지 않음.
- IDEM-09: concurrent same key 20요청 → command side effect 하나.
- IDEM-10: response record에 본문/민감 데이터 없음.

## 9. Authorization/존재 은닉

AUTH fixture는 anonymous, owner A, user B, feedback author C, moderator M, auditor R을 사용한다.

- AUTH-01: anonymous 보호 쓰기 401.
- AUTH-02: anonymous/타인/없는 Draft GET이 모두 404와 같은 public envelope.
- AUTH-03: owner ACTIVE만 PUT/publish.
- AUTH-04: PUBLISHED owner read-only link, PUT 404.
- AUTH-05: public Post/Comment/Proposal/Comparison anonymous 200.
- AUTH-06: own/parent hidden 뒤 owner/author 포함 public API 404.
- AUTH-07: public Feedback non-Post-owner status PUT 403.
- AUTH-08: parent-child ID swap 404.
- AUTH-09: direct Snapshot route 404, repository public bypass 없음.
- AUTH-10: USER `/ops` 403 before target lookup; 없는/있는 target 응답 동일.
- AUTH-11: owner/author/statusChangedBy 필드 mass assignment 400.
- AUTH-12: cookie session CSRF 없음/다른 session token 403.

타이밍은 완전 동일 보장은 하지 않지만 404 분기별로 명시적 상태 문구·식별자·크기 차이를 만들지 않는다.

## 10. Safety/rate limit/audit

- SAFE-01: author 자기 Post/Comment/Proposal withdrawal 성공.
- SAFE-02: 비작성자 public 대상 withdrawal 403.
- SAFE-03: 같은 key replay/새 key 같은 author withdrawal 모두 side effect/audit 하나.
- SAFE-04: Post withdrawal 뒤 child/Comparison/Snapshot nested read 404, child own flags 불변.
- SAFE-05: moderator가 public/author-withdrawn 대상 takedown 가능.
- SAFE-06: withdraw↔takedown 동시 실행 뒤 두 fact/audit 보존.
- SAFE-07: report 생성은 target 가시성 불변.
- SAFE-08: report와 target 회수 race에서 hidden 신규 report 없음.
- SAFE-09: audit insert 실패 시 safety command rollback.
- SAFE-10: Audit UPDATE/DELETE 권한 없음.
- SAFE-11: body/raw IP/token/session이 audit/log에 없음.
- SAFE-12: comment 11번째/시간, proposal 6번째, auth report 6번째 → 429.
- SAFE-13: anonymous report 4번째/24시간 → 429.
- SAFE-14: Retry-After 존재, 내부 bucket 미노출.
- SAFE-15: idempotent replay가 quota 미소비.
- SAFE-16: rate store 장애 시 rate-limit 대상 Comment/Proposal/Report만 503 fail closed; Draft 저장/publish, Feedback status, public GET은 영향 없음.
- SAFE-17: cache purge/DB predicate로 회수 직후 stale public read 없음.
- SAFE-18: report details/reason length와 HTML plain text 처리.
- SAFE-19: OQ-05 승인 전 Audit/Report destructive cleanup job/feature flag가 비활성이고 기간 기준 삭제가 일어나지 않음.
- SAFE-20: moderator note/public response 분리.
- SAFE-21: Post/Comment/Proposal withdraw OTHER note trim 후 1/500 code points 성공, fact/audit 값 일치.
- SAFE-22: OTHER note 누락/공백/501자/HTML → 422, fact/audit/idempotent success 없음.
- SAFE-23: non-OTHER의 non-null note → 422; null/생략은 성공.
- SAFE-24: withdraw 같은 key/정규화 note replay는 최초 결과, 같은 key 다른 note는 409; 새 key 이미 withdrawn은 audit 추가 없음.
- SAFE-25: public DTO/application/access log에는 author reasonNote 없음; AUDITOR 제한 조회만 fact/audit 동일 값을 반환.
- SAFE-26: report OPEN 생성은 revision 0, assignee null, event 없음.
- SAFE-27: OPEN→REVIEWING claim은 revision 1/event/audit 하나; 두 moderator 동시 claim은 하나 200, 하나 409.
- SAFE-28: assignee REVIEWING→OPEN release 후 다른 moderator claim 가능; 비assignee release/resolve는 403.
- SAFE-29: REVIEWING→DISMISSED는 terminal, internal note public 미노출, replay event/audit 추가 없음.
- SAFE-30: ACTIONED는 report target과 일치하는 takedown audit 필수; 누락/다른 target 422/409, valid link는 원자 성공.
- SAFE-31: Report stale expectedRevision/같은 key 다른 status는 각각 409, header/event/audit 불변.
- SAFE-32: report status event/audit insert fault 또는 takedown 연결 race는 명령 전체 rollback; partial 상태 없음.

## 11. Trusted proxy/HMAC

- PROXY-01: untrusted peer의 XFF/X-Real-IP 무시, socket peer 사용.
- PROXY-02: trusted peer가 외부 spoofed leftmost header를 정리한 정상 chain 해석.
- PROXY-03: 다중 trusted hop에서 오른쪽부터 제거해 최초 untrusted 선택.
- PROXY-04: 잘못된 IP/port/zone 입력 fail closed.
- PROXY-05: IPv4-mapped IPv6와 IPv4가 같은 canonical bytes/marker.
- PROXY-06: 같은 UTC day/IP/purpose는 같은 marker.
- PROXY-07: 다른 IP/day/purpose는 다른 marker.
- PROXY-08: current/previous key 경계 재시도.
- PROXY-09: marker TTL 생성부터 <=24시간.
- PROXY-10: raw IP가 DB/log/metric label에 없음.
- PROXY-11: master/K_day가 저장소/trace/error에 없음.
- PROXY-12: trusted proxy config 없음/모순 → anonymous report 503.
- PROXY-13: key rotation 실패 → anonymous report만 503.
- PROXY-14: challenge issuer/audience/action/expiry/필수 jti 오류 또는 jti 16~128 printable ASCII 위반 → 403, quota 미소비.
- PROXY-15: 최초 성공 뒤 만료/single-use된 같은 challenge jti+idempotency key/hash 재시도 → 최초 결과; 새 key는 거절.
- PROXY-16: UTC 날짜 경계에서 current/previous marker 활성 bucket 합계가 24시간 한도를 우회하지 않음.
- PROXY-17: reverse proxy/WAF/application access log 설정에 raw client IP가 남지 않거나 승인된 provider 최소 보존 정책으로 제한됨.
- PROXY-18: jti 누락 token은 서명이 유효해도 403이며 idempotency/rate marker 없음.
- PROXY-19: 같은 issuer+jti 최초 성공 뒤 다른 key는 `CHALLENGE_ALREADY_USED`; 동일 key/hash 만료 replay는 최초 결과와 quota 불변.
- PROXY-20: 서로 다른 issuer의 같은 jti는 다른 scope이고 raw jti/token이 DB/log/metric에 없음.
- PROXY-21: single-use marker와 idempotency record 경계가 모두 최소 24시간이며 marker 조기 cleanup으로 quota/중복 우회 불가.

## 12. R3-A 승격 fixture

P1 feature flag가 꺼진 P0에서는 v2 쓰기가 422/route unavailable이어야 한다. 승격 전 다음을 별도 suite로 통과한다.

- 4/12벽 최소·최대, 6벽 L, U, 계단형 canonical golden.
- clockwise/counter-clockwise/다른 시작점이 같은 canonical geometry/hash.
- 0 길이, 공선, 역행, duplicate vertex, non-adjacent cross/touch, 홀 유사 입력 거절.
- `draftWallId→canonicalEdgeIndex/direction→snapshotWallId` 전수 mapping.
- reversed edge offset `length-oldOffset-width`, 0/끝 경계.
- reopen 후 closing wall 제거, 남은 ID 보존, dangling 구조 보존.
- notch를 가로지르는 가구는 corners-only 오판 없이 invalid.
- keep-clear extrusion clip의 오목부 밖 영역 제외.
- publish→Proposal→Comparison wall/structure 불변.
- property/fuzz 최소 10,000 valid/invalid rings, seed 기록, FE/BE golden checksum 동일.

## 13. Migration/rollback

- MIG-01: 빈 DB forward migration 전체 성공.
- MIG-02: 각 FK/unique/check/partial index 존재 검증.
- MIG-03: immutable table application UPDATE/DELETE 거절.
- MIG-04: migration 중간 실패 후 재실행 가능.
- MIG-05: old application이 expand 단계 schema에서 P0 v1을 읽음.
- MIG-06: new application이 legacy v1 fixture를 같은 hash/결과로 읽음.
- MIG-07: application rollback 후 새 columns/tables와 Snapshot 데이터 보존.
- MIG-08: production-mode down migration이 Snapshot/audit drop을 거절.
- MIG-09: backup restore 뒤 Post↔Snapshot↔Proposal/Feedback count/checksum 일치.
- MIG-10: Report revision/event unique, assignee, takedown audit FK와 subtype deferred guard가 forward/rollback 호환됨.
- MIG-11: OQ-05 미결정 schema의 retentionPolicyVersion은 nullable이고 cleanup scheduler가 기본 비활성; rollback도 임의 기간을 활성화하지 않음.

## 14. P0 성능 시험

API 예산은 `API_CONTRACT.md` 9절과 같다. production-like DB, 같은 리전, 25 concurrent, 10 rps 15분 sustained 뒤 30 rps 1분 burst를 사용한다. dataset은 Post 10,000, Feedback 200,000, owner당 Draft 100, 각 Snapshot 가구 20/구조 8이며 page 20이다.

| ID | 시나리오 | 합격 |
|---|---|---|
| PERF-01 | Post/Proposal/Comparison GET 혼합 | p95 300ms, p99 750ms |
| PERF-02 | 목록 GET | p95 250ms, p99 600ms, deep cursor 선형 악화 없음 |
| PERF-03 | Draft GET/PUT | p95 400ms, p99 900ms |
| PERF-04 | Comment/Feedback/safety + Proposal 생성 | 각 API 예산 충족, rate 정확 |
| PERF-05 | Draft publish 최대 payload | p95 750ms, p99 1500ms, duplicate 없음 |
| PERF-06 | sustained/burst 전체 | 의도 외 5xx <0.5%, pool wait p95 <50ms |

cold start와 외부 인증 provider는 별도 보고하되 제외 사실을 명시한다. 결과에는 commit, DB/런타임 버전, 인덱스, 환경 자원, request mix, p50/p95/p99, 오류 분류를 기록한다.

## 15. 관측/오류

- OBS-01: 모든 응답/로그 correlation requestId.
- OBS-02: validation은 fieldErrors/conflicts stable shape.
- OBS-03: hidden 404 로그에 실제 상태 없음.
- OBS-04: comparison integrity/unsupported geometry high-severity signal.
- OBS-05: withdraw/takedown/audit/cache purge 실패 alert.
- OBS-06: 민감 본문/secret/header redaction 자동 test.
- OBS-07: 429/503가 안전 code와 Retry-After(해당 시)를 제공.
- OBS-08: 분석/outbox 실패가 핵심 write를 실패시키지 않음; 안전 audit 실패는 write rollback.

## 16. Reviewer handoff 합격선

1. 모든 P0 test ID가 구현 테스트 파일/CI 결과에 매핑된다.
2. skipped/flaky test가 없거나 Reviewer가 승인한 사유·기한이 있다.
3. 권한 matrix와 direct Snapshot route test가 자동화돼 있다.
4. transaction fault injection과 최소 두 개의 실제 동시성 test가 있다.
5. proxy/HMAC test가 배포 topology 설정과 함께 검증된다.
6. load test가 예산을 통과하거나 Blocker/Major로 보고된다.
7. migration/rollback과 backup restore 증거가 있다.
8. R3/R4 suite는 P0 CI와 분리되고 feature flag 비활성 상태가 검증된다.
