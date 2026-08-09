import { createServer, type Server } from "node:http";

import { createEditorState } from "../features/editor/index.js";
import { renderEditorPage } from "../components/index.js";
import { renderComparison, renderFeedbackControls, renderPublicPost } from "../features/community/index.js";

export interface Tf07WebFixture {
  readonly draftId: string;
  readonly postId: string;
  readonly proposalId: string;
}

export interface Tf07WebServer {
  readonly origin: string;
  close(): Promise<void>;
}

function html(body: string, script = ""): string {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>가구 배치 TF-07</title><style>*,*:before,*:after{box-sizing:border-box}html{overflow-x:hidden}body{margin:0;padding:1rem;max-inline-size:100%;font-family:system-ui,sans-serif;overflow-wrap:anywhere}button{min-block-size:44px;margin:.25rem}table{display:block;max-inline-size:100%;overflow:auto;border-collapse:collapse}th,td{padding:.4rem;border:1px solid #bbb;text-align:start}dialog{max-inline-size:min(32rem,calc(100vw - 2rem))}</style></head><body>${body}<script>${script}</script></body></html>`;
}

function editorScript(): string {
  return `(()=>{
    const root=document.querySelector('[data-editor-root]');
    if(!root)return;
    let pending=null;
    let deleted=null;
    const status=()=>root.querySelector('[role=status]');
    const focus=(selector)=>root.querySelector(selector)?.focus();
    const undoButton=()=>root.querySelector('[data-tf07-undo]');
    const announce=(message)=>{const live=status();if(live)live.textContent=message;};
    root.addEventListener('keydown',(event)=>{
      if(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].includes(event.key))event.preventDefault();
    });
    root.addEventListener('click',(event)=>{
      const target=event.target.closest('button');
      if(!target)return;
      const action=target.dataset.editorAction||target.dataset.action;
      if(action==='request-delete'){
        const item=target.closest('li');
        if(!item)return;
        pending={label:target.textContent.replace(/ 삭제$/,''),item};
        const dialog=document.createElement('dialog');
        dialog.setAttribute('aria-modal','true');
        dialog.setAttribute('aria-labelledby','tf07-delete-title');
        dialog.innerHTML='<h2 id="tf07-delete-title">'+pending.label+'을 삭제할까요?</h2><p>현재 Draft에서 제거됩니다.</p><button type="button" data-tf07-cancel>취소</button><button type="button" data-tf07-confirm>삭제</button>';
        root.append(dialog);
        if(typeof dialog.showModal==='function')dialog.showModal();else dialog.open=true;
        dialog.querySelector('[data-tf07-cancel]').focus();
        return;
      }
      if(target.hasAttribute('data-tf07-cancel')){
        target.closest('dialog')?.remove();
        if(pending?.item?.isConnected)pending.item.querySelector('[data-editor-action="request-delete"]')?.focus();
        pending=null;
        return;
      }
      if(target.hasAttribute('data-tf07-confirm')){
        const dialog=target.closest('dialog');
        const item=pending?.item;
        const parent=item?.parentElement;
        if(!item||!parent){dialog?.remove();pending=null;return;}
        deleted={label:pending.label,item,parent,nextSibling:item.nextSibling};
        item.remove();
        pending=null;
        dialog?.remove();
        undoButton()?.remove();
        const undo=document.createElement('button');
        undo.type='button';
        undo.textContent='실행 취소';
        undo.dataset.tf07Undo='true';
        root.querySelector('footer')?.append(undo);
        announce(deleted.label+'을 삭제했습니다');
        focus('[data-editor-list-heading="furniture"]');
        return;
      }
      if(target.dataset.tf07Undo==='true'){
        if(!deleted||deleted.item.isConnected)return;
        deleted.parent.insertBefore(deleted.item,deleted.nextSibling);
        target.remove();
        const restored=deleted;
        deleted=null;
        announce('삭제를 실행 취소했습니다');
        restored.item.querySelector('[data-editor-action="select"]')?.focus();
      }
    });
  })();`;
}

function postScript(fixture: Tf07WebFixture): string {
  return `(()=>{const root=document.querySelector('[data-tf07-post]');if(!root)return;root.addEventListener('click',(event)=>{const target=event.target.closest('button');if(!target)return;if(target.dataset.action==='proposal:new'){location.assign('/posts/${fixture.postId}/proposals/new');return;}if(target.dataset.action==='feedback:PLANNED'){const live=root.querySelector('[role=status]');if(live)live.textContent='반영 예정 상태로 기록했습니다';return;}if(target.dataset.action==='report:post'){const dialog=document.createElement('dialog');dialog.open=true;dialog.setAttribute('aria-label','신고');dialog.innerHTML='<p>신고 사유를 선택하세요.</p><button type="button">닫기</button>';root.append(dialog);dialog.querySelector('button').focus();}});})();`;
}

function comparisonScript(): string {
  return `(()=>{const root=document.querySelector('[data-tf07-comparison]');if(!root)return;const activate=(tab)=>{for(const button of root.querySelectorAll('[role=tab]'))button.setAttribute('aria-selected',String(button.dataset.comparisonTab===tab));for(const panel of root.querySelectorAll('[role=tabpanel]'))panel.hidden=panel.id!=='comparison-'+tab+'-panel';root.querySelector('[data-comparison-tab="'+tab+'"]').focus();};root.addEventListener('keydown',(event)=>{const tab=event.target.closest('[role=tab]');if(!tab)return;const next=['ArrowRight','ArrowDown','End'].includes(event.key)?'proposal':['ArrowLeft','ArrowUp','Home'].includes(event.key)?'original':null;if(next){event.preventDefault();activate(next);}});root.addEventListener('click',(event)=>{const tab=event.target.closest('[data-comparison-tab]');if(tab)activate(tab.dataset.comparisonTab);});})();`;
}

function editorPage(fixture: Tf07WebFixture): string {
  const document = {
    snapshotSchemaVersion: 1 as const,
    geometry: { version: 1 as const, kind: "RECTANGLE" as const, widthMm: 4_000, depthMm: 3_000 },
    structures: [],
    furniture: [{ draftFurnitureId: "desk", name: "책상", note: null, widthMm: 1_200, depthMm: 600, placement: { xMm: 1_000, yMm: 1_200, rotation: 0 as const } }],
    publication: { title: "TF-07 작업실", description: "시드된 편집 배치" },
  };
  return html(renderEditorPage(createEditorState(fixture.draftId, 0, document)), editorScript());
}

function postPage(fixture: Tf07WebFixture): string {
  const post = renderPublicPost({ title: "TF-07 작업실 배치", authorDisplayName: "TF-07 작성자", description: "승인된 route로 만든 공개 배치입니다.", feedbackCounts: { OPEN: 0, ACKNOWLEDGED: 0, PLANNED: 0, DECLINED: 0 } }, true);
  const controls = renderFeedbackControls({ receptionStatus: "OPEN", statusChangedAt: "2026-08-10T00:00:00.000Z", statusRevision: 0 }, true);
  return html(`<main data-tf07-post="true">${post}<section aria-label="피드백 상태 변경">${controls}</section><button type="button" data-action="report:post">신고</button></main>`, postScript(fixture));
}

function comparisonPage(): string {
  return html(`<main data-tf07-comparison="true">${renderComparison([{ furnitureId: "desk", name: "책상", changed: true, changeLabel: "이동", original: { xMm: 1_000, yMm: 1_200, rotation: 0 }, proposal: { xMm: 1_300, yMm: 1_200, rotation: 90 } }])}</main>`, comparisonScript());
}

function proposalPage(): string {
  return html('<main><h1>배치안 제안</h1><p>원본과 동일하게 유지됩니다.</p></main>');
}

function notFound(): string { return html("<main><h1>찾을 수 없습니다.</h1></main>"); }

export async function startTf07WebServer(fixture: Tf07WebFixture): Promise<Tf07WebServer> {
  const server = createServer((request, response) => {
    const pathname = new URL(request.url ?? "/", "http://tf07.invalid").pathname;
    const found = pathname === `/drafts/${fixture.draftId}` ? editorPage(fixture)
      : pathname === `/posts/${fixture.postId}` ? postPage(fixture)
      : pathname === `/posts/${fixture.postId}/proposals/new` ? proposalPage()
      : pathname === `/posts/${fixture.postId}/proposals/${fixture.proposalId}/comparison` ? comparisonPage()
      : null;
    const body = found ?? notFound();
    response.writeHead(found === null ? 404 : 200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(body);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { server.off("error", reject); resolve(); });
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("TF07_WEB_LISTEN_ADDRESS_UNAVAILABLE");
  return Object.freeze({
    origin: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  });
}
