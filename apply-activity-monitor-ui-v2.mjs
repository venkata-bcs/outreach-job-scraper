import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dir = path.join(root, 'demo', 'structure-ui');
const indexPath = path.join(dir, 'index.html');
const jsPath = path.join(dir, 'activity-ui.js');
const cssPath = path.join(dir, 'activity-ui.css');

if (!fs.existsSync(indexPath)) {
  throw new Error(
    'demo/structure-ui/index.html not found. Run from C:\\Users\\Vikas\\scraper.',
  );
}

const js = String.raw`(() => {
  'use strict';

  const KEY = 'agentic-loop.activity.v1';

  const STAGES = [
    'REQUEST',
    'BROWSER',
    'ACCESS',
    'RENDER',
    'STRUCTURE',
    'RECORDS',
    'FIELDS',
    'AI',
    'RESULT',
  ];

  const stageState =
    new Map(
      STAGES.map(
        stage => [
          stage,
          'waiting',
        ],
      ),
    );

  let events = [];
  let filter = 'all';
  let pending = 0;

  let drawer;
  let backdrop;
  let eventList;
  let pipeline;
  let activityButton;
  let miniStatus;


  function load() {
    try {
      const stored =
        JSON.parse(
          sessionStorage.getItem(
            KEY,
          ) || '[]',
        );

      events =
        Array.isArray(
          stored,
        )
          ? stored.slice(
              -200,
            )
          : [];

    } catch {
      events = [];
    }
  }


  function save() {
    try {
      sessionStorage.setItem(
        KEY,
        JSON.stringify(
          events.slice(
            -200,
          ),
        ),
      );
    } catch {
      // Best effort only.
    }
  }


  function time() {
    return new Date()
      .toLocaleTimeString(
        [],
        {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        },
      );
  }


  function safeUrl(
    value,
  ) {
    try {
      const url =
        new URL(
          String(
            value || '',
          ),
          location.href,
        );

      return (
        url.origin
        + url.pathname
      );

    } catch {

      return String(
        value || '',
      )
        .split(
          '?',
        )[0]
        .split(
          '#',
        )[0];
    }
  }


  function icon(
    level,
  ) {
    if (
      level === 'success'
    ) {
      return '✓';
    }

    if (
      level === 'warning'
    ) {
      return '⚠';
    }

    if (
      level === 'error'
    ) {
      return '×';
    }

    if (
      level === 'running'
    ) {
      return '◉';
    }

    return '•';
  }


  function log({
    stage = 'SYSTEM',
    level = 'info',
    message = '',
    detail = '',
    technical = '',
  }) {

    events.push({
      time:
        time(),

      stage,

      level,

      message:
        String(
          message,
        ),

      detail:
        String(
          detail,
        ),

      technical:
        String(
          technical,
        ),
    });


    if (
      events.length > 200
    ) {
      events =
        events.slice(
          -200,
        );
    }


    save();

    renderEvents();

    syncMiniStatus();
  }


  function setStage(
    stage,
    value,
  ) {

    if (
      stageState.has(
        stage,
      )
    ) {
      stageState.set(
        stage,
        value,
      );
    }


    renderPipeline();
  }


  function resetPipeline() {

    for (
      const stage
      of STAGES
    ) {

      stageState.set(
        stage,
        'waiting',
      );
    }


    renderPipeline();
  }


  function renderPipeline() {

    if (
      !pipeline
    ) {
      return;
    }


    pipeline.innerHTML =
      '';


    for (
      const stage
      of STAGES
    ) {

      const row =
        document.createElement(
          'div',
        );


      row.className =
        'activity-step '
        + (
          stageState.get(
            stage,
          )
          || 'waiting'
        );


      row.innerHTML =
        '<span class="activity-dot"></span>'
        + '<span>'
        + stage
        + '</span>';


      pipeline.append(
        row,
      );
    }
  }


  function renderEvents() {

    if (
      !eventList
    ) {
      return;
    }


    eventList.innerHTML =
      '';


    const visible =
      filter === 'all'
        ? events
        : events.filter(
            item =>
              item.level
              === filter,
          );


    if (
      visible.length === 0
    ) {

      eventList.innerHTML =
        '<div class="activity-empty">'
        + '<strong>No activity yet</strong>'
        + '<span>Start discovery or analysis to see the execution flow.</span>'
        + '</div>';


      return;
    }


    for (
      const item
      of [
        ...visible,
      ].reverse()
    ) {

      const row =
        document.createElement(
          'article',
        );


      row.className =
        'activity-event '
        + item.level;


      const technical =
        item.technical
          ? (
              '<details>'
              + '<summary>Technical details</summary>'
              + '<pre></pre>'
              + '</details>'
            )
          : '';


      row.innerHTML =
        '<div class="activity-event-icon">'
        + icon(
            item.level,
          )
        + '</div>'
        + '<div class="activity-event-body">'
        + '<div class="activity-event-head">'
        + '<span>'
        + item.stage
        + '</span>'
        + '<time>'
        + item.time
        + '</time>'
        + '</div>'
        + '<strong class="activity-event-message"></strong>'
        + '<span class="activity-event-detail"></span>'
        + technical
        + '</div>';


      row
        .querySelector(
          '.activity-event-message',
        )
        .textContent =
          item.message;


      const detail =
        row.querySelector(
          '.activity-event-detail',
        );


      detail.textContent =
        item.detail;


      if (
        !item.detail
      ) {
        detail.hidden =
          true;
      }


      const pre =
        row.querySelector(
          'pre',
        );


      if (
        pre
      ) {
        pre.textContent =
          item.technical;
      }


      eventList.append(
        row,
      );
    }
  }


  function syncMiniStatus() {

    if (
      !miniStatus
    ) {
      return;
    }


    if (
      pending > 0
    ) {

      miniStatus.dataset.state =
        'running';

      return;
    }


    const latest =
      [
        ...events,
      ]
        .reverse()
        .find(
          item =>
            [
              'error',
              'warning',
              'success',
            ].includes(
              item.level,
            ),
        );


    miniStatus.dataset.state =
      latest?.level
      || 'ready';
  }


  function open() {

    drawer.classList.add(
      'open',
    );

    backdrop.classList.add(
      'open',
    );

    activityButton
      ?.classList.add(
        'active',
      );


    renderEvents();
  }


  function close() {

    drawer.classList.remove(
      'open',
    );

    backdrop.classList.remove(
      'open',
    );

    activityButton
      ?.classList.remove(
        'active',
      );
  }


  function createDrawer() {

    backdrop =
      document.createElement(
        'div',
      );


    backdrop.className =
      'activity-backdrop';


    drawer =
      document.createElement(
        'aside',
      );


    drawer.className =
      'activity-drawer';


    drawer.id =
      'agenticActivityDrawer';


    drawer.innerHTML =
      '<header class="activity-header">'
      + '<div>'
      + '<small>EXECUTION OBSERVABILITY</small>'
      + '<h2>Activity</h2>'
      + '<p>See what Agentic Loop is doing during each run.</p>'
      + '</div>'
      + '<button id="activityClose" type="button">×</button>'
      + '</header>'

      + '<section class="activity-current">'
      + '<div class="activity-current-title">'
      + '<span class="activity-live-dot"></span>'
      + '<div>'
      + '<strong>Current Run</strong>'
      + '<span>Live execution pipeline</span>'
      + '</div>'
      + '</div>'
      + '<div id="activityPipeline" class="activity-pipeline"></div>'
      + '</section>'

      + '<section class="activity-toolbar">'
      + '<div>'
      + '<button data-filter="all" class="active">All</button>'
      + '<button data-filter="warning">Warnings</button>'
      + '<button data-filter="error">Errors</button>'
      + '</div>'
      + '<button id="activityClear">Clear</button>'
      + '</section>'

      + '<section id="activityList" class="activity-list"></section>';


    document.body.append(
      backdrop,
      drawer,
    );


    eventList =
      drawer.querySelector(
        '#activityList',
      );


    pipeline =
      drawer.querySelector(
        '#activityPipeline',
      );


    drawer
      .querySelector(
        '#activityClose',
      )
      .addEventListener(
        'click',
        close,
      );


    backdrop.addEventListener(
      'click',
      close,
    );


    drawer
      .querySelector(
        '#activityClear',
      )
      .addEventListener(
        'click',
        () => {

          events =
            [];

          save();

          resetPipeline();

          renderEvents();

          syncMiniStatus();
        },
      );


    drawer
      .querySelectorAll(
        '[data-filter]',
      )
      .forEach(
        button => {

          button.addEventListener(
            'click',
            () => {

              filter =
                button.dataset.filter
                || 'all';


              drawer
                .querySelectorAll(
                  '[data-filter]',
                )
                .forEach(
                  item =>
                    item.classList.remove(
                      'active',
                    ),
                );


              button.classList.add(
                'active',
              );


              renderEvents();
            },
          );
        },
      );
  }


  function createSidebarButton() {

    const nav =
      document.querySelector(
        '.exact-nav',
      );


    const sidebar =
      document.querySelector(
        '.exact-sidebar',
      );


    if (
      !nav
      || !sidebar
    ) {
      return;
    }


    activityButton =
      document.createElement(
        'button',
      );


    activityButton.type =
      'button';


    activityButton.id =
      'agenticActivityNav';


    activityButton.className =
      'exact-nav-button';


    activityButton.innerHTML =
      '<span class="exact-nav-icon">≋</span>'
      + '<span class="exact-nav-label">Activity</span>';


    activityButton.addEventListener(
      'click',
      open,
    );


    const history =
      [
        ...nav.querySelectorAll(
          '.exact-nav-button',
        ),
      ]
        .find(
          item =>
            (
              item.textContent
              || ''
            )
              .includes(
                'History',
              ),
        );


    if (
      history
    ) {

      nav.insertBefore(
        activityButton,
        history,
      );

    } else {

      nav.append(
        activityButton,
      );
    }


    miniStatus =
      document.createElement(
        'button',
      );


    miniStatus.type =
      'button';


    miniStatus.className =
      'activity-mini-status';


    miniStatus.dataset.state =
      'ready';


    miniStatus.innerHTML =
      '<span class="activity-mini-dot"></span>';


    miniStatus.addEventListener(
      'click',
      open,
    );


    const spacer =
      sidebar.querySelector(
        '.exact-nav-spacer',
      );


    if (
      spacer
    ) {

      sidebar.insertBefore(
        miniStatus,
        spacer,
      );
    }
  }


  function classify(
    url,
  ) {

    const clean =
      safeUrl(
        url,
      );


    if (
      clean.includes(
        '/api/structure/discover',
      )
    ) {

      return {
        stage:
          'STRUCTURE',

        start:
          'Discovering website structure...',

        done:
          'Structure discovery complete.',

        steps: [
          'REQUEST',
          'BROWSER',
          'ACCESS',
          'RENDER',
          'STRUCTURE',
        ],
      };
    }


    if (
      clean.includes(
        '/api/structure/preview',
      )
    ) {

      return {
        stage:
          'RENDER',

        start:
          'Loading page preview...',

        done:
          'Page preview ready.',

        steps: [
          'BROWSER',
          'RENDER',
        ],
      };
    }


    if (
      clean.includes(
        '/api/structure/analyze-target',
      )
    ) {

      return {
        stage:
          'RECORDS',

        start:
          'Analyzing records and fields...',

        done:
          'Target analysis complete.',

        steps: [
          'RECORDS',
          'FIELDS',
        ],
      };
    }


    if (
      clean.includes(
        '/api/structure/scrape-selected',
      )
    ) {

      return {
        stage:
          'RESULT',

        start:
          'Scraping selected data...',

        done:
          'Scrape completed.',

        steps: [
          'RESULT',
        ],
      };
    }


    return clean.includes(
      '/api/',
    )
      ? {
          stage:
            'REQUEST',

          start:
            'Sending request...',

          done:
            'Request complete.',

          steps: [
            'REQUEST',
          ],
        }
      : null;
  }


  function summarize(
    payload,
    operation,
    requestUrl,
  ) {

    if (
      !payload
      || typeof payload !== 'object'
    ) {
      return;
    }


    const parts =
      [];


    const nodes =
      payload.nodeCount
      ?? payload.discoveredCount
      ?? payload.totalNodes;


    const records =
      payload.recordCount
      ?? payload.recordsDetected
      ?? payload.recordAnalysis
        ?.recordCount
      ?? payload.collection
        ?.recordCount;


    const fields =
      payload.suggestionCount
      ?? (
        Array.isArray(
          payload.suggestions,
        )
          ? payload.suggestions.length
          : undefined
      );


    if (
      Number.isFinite(
        nodes,
      )
    ) {

      parts.push(
        String(
          nodes,
        )
        + ' nodes',
      );
    }


    if (
      Number.isFinite(
        records,
      )
    ) {

      parts.push(
        String(
          records,
        )
        + ' records',
      );
    }


    if (
      Number.isFinite(
        fields,
      )
    ) {

      parts.push(
        String(
          fields,
        )
        + ' fields',
      );
    }


    if (
      Number.isFinite(
        payload.warningCount,
      )
      && payload.warningCount > 0
    ) {

      parts.push(
        String(
          payload.warningCount,
        )
        + ' warnings',
      );
    }


    if (
      parts.length
    ) {

      log({
        stage:
          operation.stage,

        message:
          'Run details updated.',

        detail:
          parts.join(
            ' · ',
          ),
      });
    }


    if (
      safeUrl(
        requestUrl,
      )
        .includes(
          '/api/structure/analyze-target',
        )
      && typeof payload.semanticStatus
        === 'string'
    ) {

      const semantic =
        payload.semanticStatus
          .toUpperCase();


      if (
        semantic.includes(
          'SUCCESS',
        )
        || semantic.includes(
          'COMPLETE',
        )
      ) {

        setStage(
          'AI',
          'success',
        );


        log({
          stage:
            'AI',

          level:
            'success',

          message:
            'Semantic analysis completed.',
        });

      } else if (
        semantic.includes(
          'DISABLED',
        )
        || semantic.includes(
          'SKIPPED',
        )
      ) {

        setStage(
          'AI',
          'waiting',
        );


        log({
          stage:
            'AI',

          message:
            'Semantic AI was not used.',

          detail:
            'Deterministic fields remain available.',
        });

      } else {

        setStage(
          'AI',
          'warning',
        );


        log({
          stage:
            'AI',

          level:
            'warning',

          message:
            'Semantic analysis used fallback.',

          detail:
            payload.semanticStatus,
        });
      }
    }
  }


  function monitorFetch() {

    if (
      window.fetch
        .__agenticActivityWrapped
    ) {
      return;
    }


    const original =
      window.fetch.bind(
        window,
      );


    const wrapped =
      async function(
        input,
        init,
      ) {

        const requestUrl =
          typeof input === 'string'
            ? input
            : input?.url;


        const operation =
          classify(
            requestUrl,
          );


        if (
          !operation
        ) {

          return original(
            input,
            init,
          );
        }


        const started =
          performance.now();


        pending +=
          1;


        operation.steps
          .forEach(
            stage =>
              setStage(
                stage,
                'running',
              ),
          );


        log({
          stage:
            operation.stage,

          level:
            'running',

          message:
            operation.start,

          detail:
            safeUrl(
              requestUrl,
            ),
        });


        syncMiniStatus();


        try {

          const response =
            await original(
              input,
              init,
            );


          const duration =
            Math.round(
              performance.now()
              - started,
            );


          if (
            !response.ok
          ) {

            operation.steps
              .forEach(
                stage =>
                  setStage(
                    stage,
                    'error',
                  ),
              );


            log({
              stage:
                operation.stage,

              level:
                'error',

              message:
                'Request failed with HTTP '
                + response.status
                + '.',

              detail:
                String(
                  duration,
                )
                + ' ms',

              technical:
                safeUrl(
                  requestUrl,
                )
                + '\nHTTP '
                + response.status,
            });


            return response;
          }


          operation.steps
            .forEach(
              stage =>
                setStage(
                  stage,
                  'success',
                ),
            );


          log({
            stage:
              operation.stage,

            level:
              'success',

            message:
              operation.done,

            detail:
              String(
                duration,
              )
              + ' ms',
          });


          if (
            (
              response.headers.get(
                'content-type',
              )
              || ''
            )
              .includes(
                'application/json',
              )
          ) {

            response
              .clone()
              .json()
              .then(
                payload =>
                  summarize(
                    payload,
                    operation,
                    requestUrl,
                  ),
              )
              .catch(
                () => {},
              );
          }


          return response;

        } catch (
          error
        ) {

          operation.steps
            .forEach(
              stage =>
                setStage(
                  stage,
                  'error',
                ),
            );


          log({
            stage:
              operation.stage,

            level:
              'error',

            message:
              'Request failed.',

            technical:
              error instanceof Error
                ? (
                    error.stack
                    || error.message
                  )
                : String(
                    error,
                  ),
          });


          throw error;

        } finally {

          pending =
            Math.max(
              0,
              pending - 1,
            );


          syncMiniStatus();
        }
      };


    wrapped.__agenticActivityWrapped =
      true;


    window.fetch =
      wrapped;
  }


  function monitorClicks() {

    document.addEventListener(
      'click',
      event => {

        const target =
          event.target instanceof Element
            ? event.target
            : null;


        if (
          !target
        ) {
          return;
        }


        if (
          target.closest(
            '#exactTargetGo, #discoverButton',
          )
        ) {

          resetPipeline();


          log({
            stage:
              'REQUEST',

            message:
              'Discovery requested by user.',
          });

        } else if (
          target.closest(
            '#exactAnalyzeButton',
          )
        ) {

          log({
            stage:
              'FIELDS',

            message:
              'Field analysis requested by user.',
          });

        } else if (
          target.closest(
            '#exactScrapeSelected, #scrapeButton',
          )
        ) {

          log({
            stage:
              'RESULT',

            message:
              'Scrape requested by user.',
          });

        } else if (
          target.closest(
            '#exactExportPlan',
          )
        ) {

          log({
            stage:
              'RESULT',

            message:
              'CSV export requested.',
          });
        }
      },
      true,
    );
  }


  function monitorErrors() {

    window.addEventListener(
      'error',
      event => {

        log({
          stage:
            'SYSTEM',

          level:
            'error',

          message:
            'UI error detected.',

          technical:
            event.error instanceof Error
              ? (
                  event.error.stack
                  || event.error.message
                )
              : event.message,
        });
      },
    );


    window.addEventListener(
      'unhandledrejection',
      event => {

        const reason =
          event.reason;


        log({
          stage:
            'SYSTEM',

          level:
            'error',

          message:
            'Unhandled operation failure.',

          technical:
            reason instanceof Error
              ? (
                  reason.stack
                  || reason.message
                )
              : String(
                  reason,
                ),
        });
      },
    );
  }


  function mount() {

    if (
      document.getElementById(
        'agenticActivityDrawer',
      )
    ) {
      return;
    }


    load();

    createDrawer();

    createSidebarButton();

    monitorFetch();

    monitorClicks();

    monitorErrors();

    renderPipeline();

    renderEvents();

    syncMiniStatus();


    if (
      events.length === 0
    ) {

      log({
        stage:
          'SYSTEM',

        level:
          'success',

        message:
          'Activity monitor ready.',
      });
    }


    window.AgenticActivity = {
      open,
      close,
      log,
      resetPipeline,
      setStage,
    };
  }


  if (
    document.readyState === 'loading'
  ) {

    document.addEventListener(
      'DOMContentLoaded',
      mount,
      {
        once:
          true,
      },
    );

  } else {

    mount();
  }
})();`;


const css = String.raw`
.activity-backdrop {
  position: fixed;
  inset: 0;
  z-index: 19990;
  background: rgba(19,22,32,.30);
  opacity: 0;
  pointer-events: none;
  transition: opacity .18s ease;
}

.activity-backdrop.open {
  opacity: 1;
  pointer-events: auto;
}

.activity-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 20000;

  width: min(
    560px,
    calc(100vw - 72px)
  );

  display: flex;
  flex-direction: column;

  background: #fff;

  border-left:
    1px solid #e6e8ef;

  box-shadow:
    -20px 0 50px
    rgba(22,25,35,.13);

  transform:
    translateX(102%);

  transition:
    transform .22s
    cubic-bezier(.2,.8,.2,1);
}

.activity-drawer.open {
  transform:
    translateX(0);
}

.activity-header {
  display: flex;
  justify-content: space-between;
  gap: 24px;

  padding:
    28px 30px 22px;

  border-bottom:
    1px solid #e6e8ef;
}

.activity-header small {
  color: #7c3aed;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .13em;
}

.activity-header h2 {
  margin:
    6px 0 0;

  font-size:
    24px;
}

.activity-header p {
  margin:
    7px 0 0;

  color:
    #74798a;

  font-size:
    13px;
}

.activity-header button {
  width: 36px;
  height: 36px;

  border:
    1px solid #e6e8ef;

  border-radius:
    10px;

  background:
    #fff;

  font-size:
    22px;

  cursor:
    pointer;
}

.activity-current {
  margin:
    22px 24px 14px;

  padding:
    18px;

  border:
    1px solid #e6e8ef;

  border-radius:
    14px;

  background:
    linear-gradient(
      #fff,
      #fafafe
    );
}

.activity-current-title {
  display: flex;
  align-items: center;
  gap: 11px;
}

.activity-current-title > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.activity-current-title span {
  font-size: 11px;
  color: #74798a;
}

.activity-live-dot {
  width: 10px;
  height: 10px;

  border-radius:
    50%;

  background:
    #169b62;

  box-shadow:
    0 0 0 5px
    rgba(22,155,98,.10);
}

.activity-pipeline {
  display: grid;

  grid-template-columns:
    repeat(
      3,
      minmax(0,1fr)
    );

  gap:
    8px;

  margin-top:
    17px;
}

.activity-step {
  display: flex;
  align-items: center;
  gap: 7px;

  min-height:
    30px;

  padding:
    0 9px;

  border:
    1px solid #e6e8ef;

  border-radius:
    8px;

  color:
    #8a8e9c;

  font-size:
    9px;

  font-weight:
    800;

  letter-spacing:
    .06em;
}

.activity-dot {
  width: 6px;
  height: 6px;

  border-radius:
    50%;

  background:
    #c7cad3;
}

.activity-step.running {
  color:
    #2676d9;

  background:
    rgba(38,118,217,.04);
}

.activity-step.running
.activity-dot {
  background:
    #2676d9;
}

.activity-step.success {
  color:
    #169b62;

  background:
    rgba(22,155,98,.035);
}

.activity-step.success
.activity-dot {
  background:
    #169b62;
}

.activity-step.warning {
  color:
    #d99100;
}

.activity-step.warning
.activity-dot {
  background:
    #d99100;
}

.activity-step.error {
  color:
    #d44747;
}

.activity-step.error
.activity-dot {
  background:
    #d44747;
}

.activity-toolbar {
  display: flex;
  justify-content: space-between;

  padding:
    0 24px 14px;
}

.activity-toolbar > div {
  display: flex;
  gap: 6px;
}

.activity-toolbar button {
  padding:
    7px 10px;

  border:
    1px solid #e6e8ef;

  border-radius:
    8px;

  background:
    #fff;

  color:
    #626675;

  font-size:
    11px;

  font-weight:
    700;

  cursor:
    pointer;
}

.activity-toolbar button.active {
  color:
    #7c3aed;

  background:
    rgba(124,58,237,.055);
}

.activity-list {
  flex: 1;
  overflow-y: auto;

  padding:
    0 24px 30px;
}

.activity-event {
  display: grid;

  grid-template-columns:
    30px minmax(0,1fr);

  gap:
    10px;

  padding:
    13px 0;

  border-bottom:
    1px solid #eef0f4;
}

.activity-event-icon {
  display: grid;
  place-items: center;

  width: 27px;
  height: 27px;

  border-radius:
    8px;

  background:
    #f1f3f7;

  font-weight:
    900;
}

.activity-event.success
.activity-event-icon {
  color:
    #169b62;

  background:
    rgba(22,155,98,.09);
}

.activity-event.running
.activity-event-icon {
  color:
    #2676d9;

  background:
    rgba(38,118,217,.09);
}

.activity-event.warning
.activity-event-icon {
  color:
    #d99100;

  background:
    rgba(217,145,0,.10);
}

.activity-event.error
.activity-event-icon {
  color:
    #d44747;

  background:
    rgba(212,71,71,.09);
}

.activity-event-head {
  display: flex;
  justify-content: space-between;
  gap: 14px;

  margin-bottom:
    4px;

  color:
    #777c8a;

  font-size:
    9px;

  font-weight:
    900;

  letter-spacing:
    .09em;
}

.activity-event-head time {
  color:
    #a0a4b0;

  font-weight:
    400;

  letter-spacing:
    0;
}

.activity-event-message {
  display: block;

  font-size:
    12px;

  line-height:
    1.45;
}

.activity-event-detail {
  display: block;

  margin-top:
    4px;

  color:
    #737786;

  font-size:
    11px;
}

.activity-event details {
  margin-top:
    8px;
}

.activity-event summary {
  color:
    #7a7e8c;

  font-size:
    10px;

  font-weight:
    700;

  cursor:
    pointer;
}

.activity-event pre {
  max-height:
    160px;

  overflow:
    auto;

  padding:
    10px;

  border-radius:
    8px;

  background:
    #f5f6f8;

  color:
    #525665;

  font-size:
    10px;

  white-space:
    pre-wrap;
}

.activity-empty {
  display: flex;
  flex-direction: column;
  align-items: center;

  padding:
    55px 25px;

  text-align:
    center;
}

.activity-empty span {
  margin-top:
    6px;

  color:
    #8a8e9b;

  font-size:
    11px;
}

.activity-mini-status {
  display: flex;
  align-items: center;
  justify-content: center;

  width:
    calc(100% - 12px);

  margin:
    0 6px 8px;

  padding:
    8px 7px;

  border:
    0;

  border-radius:
    9px;

  background:
    transparent;

  cursor:
    pointer;
}

.activity-mini-dot {
  width: 7px;
  height: 7px;

  border-radius:
    50%;

  background:
    #169b62;
}

.activity-mini-status[data-state="running"]
.activity-mini-dot {
  background:
    #2676d9;
}

.activity-mini-status[data-state="warning"]
.activity-mini-dot {
  background:
    #d99100;
}

.activity-mini-status[data-state="error"]
.activity-mini-dot {
  background:
    #d44747;
}

@media (max-width: 720px) {
  .activity-drawer {
    width:
      calc(100vw - 22px);
  }

  .activity-pipeline {
    grid-template-columns:
      repeat(
        2,
        minmax(0,1fr)
      );
  }
}
`;


fs.writeFileSync(
  jsPath,
  js,
  'utf8',
);

fs.writeFileSync(
  cssPath,
  css,
  'utf8',
);


let html =
  fs.readFileSync(
    indexPath,
    'utf8',
  );


if (
  !html.includes(
    '/activity-ui.css',
  )
) {

  const anchor =
    '    <link\n'
    + '        rel="stylesheet"\n'
    + '        href="/exact-ui.css"\n'
    + '    >';


  if (
    !html.includes(
      anchor,
    )
  ) {

    throw new Error(
      'Could not locate exact-ui.css in index.html.',
    );
  }


  html =
    html.replace(
      anchor,
      anchor
      + '\n\n'
      + '    <link\n'
      + '        rel="stylesheet"\n'
      + '        href="/activity-ui.css"\n'
      + '    >',
    );
}


if (
  !html.includes(
    '/activity-ui.js',
  )
) {

  const anchor =
    '    <script src="/exact-ui.js"></script>';


  if (
    !html.includes(
      anchor,
    )
  ) {

    throw new Error(
      'Could not locate exact-ui.js in index.html.',
    );
  }


  html =
    html.replace(
      anchor,
      anchor
      + '\n'
      + '    <script src="/activity-ui.js"></script>',
    );
}


fs.writeFileSync(
  indexPath,
  html,
  'utf8',
);


console.log('');
console.log(
  '[Activity UI V2] Installed successfully.',
);

console.log(
  '- Activity tab added',
);

console.log(
  '- Live request/pipeline events added',
);

console.log(
  '- Warnings/errors/technical details added',
);

console.log(
  '- Existing scraper logic unchanged',
);

console.log(
  '- OpenRouter calls: 0',
);

console.log('');