export const STYLE_ID = 'dsh-taskpulse/styles'

export const PULSE_CSS = `
.tp-card,
.tp-capsule-wrap {
  --tp-accent: #5867f2;
  --tp-accent-2: #12a9c4;
  --tp-success: #119a6c;
  --tp-warn: #d58a17;
  --tp-danger: #df5158;
  --tp-text: var(--dsw-alias-label-primary, light-dark(#172033, #eef1fa));
  --tp-text-2: var(--dsw-alias-label-secondary, light-dark(#485368, #b8c1d6));
  --tp-text-3: var(--dsw-alias-label-tertiary, light-dark(#7d8799, #8e99ae));
  --tp-line: var(--dsw-alias-border-l1, light-dark(rgba(20, 30, 55, .10), rgba(255, 255, 255, .10)));
  --tp-panel: var(--dsw-specific-menu, light-dark(rgba(255, 255, 255, .92), rgba(25, 29, 41, .92)));
  --tp-soft: light-dark(rgba(23, 32, 51, .045), rgba(255, 255, 255, .06));
  --tp-shadow: var(--dsw-elevation-panel, 0 10px 34px light-dark(rgba(19, 29, 58, .11), rgba(0, 0, 0, .42)));
  --tp-blur: var(--dsw-menu-backdrop-filter, blur(20px) saturate(1.35));
  --tp-font: var(--dsh-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif);
  color-scheme: light dark;
  font-family: var(--tp-font);
  -webkit-font-smoothing: antialiased;
}

.tp-card {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  max-width: var(--dsh-composer-card-max-width, 820px);
  margin: 0 auto;
  overflow: hidden;
  color: var(--tp-text);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--tp-accent) 5%, transparent), transparent 74px),
    var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: var(--dsw-radius-lg, 16px);
  box-shadow: var(--tp-shadow), inset 0 1px 0 light-dark(rgba(255, 255, 255, .65), rgba(255, 255, 255, .05));
  backdrop-filter: var(--tp-blur);
  -webkit-backdrop-filter: var(--tp-blur);
  animation: tp-rise .26s cubic-bezier(.2, .8, .2, 1);
}

.tp-card *,
.tp-capsule-wrap * {
  box-sizing: border-box;
}

.tp-card::before {
  content: "";
  position: absolute;
  inset: 0 0 auto 0;
  height: 2px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 70%, transparent) 22%, color-mix(in srgb, var(--tp-accent-2) 70%, transparent) 70%, transparent);
  opacity: .85;
}

.tp-card--active { --tp-tone: var(--tp-accent); }
.tp-card--waiting { --tp-tone: var(--tp-warn); }
.tp-card--success { --tp-tone: var(--tp-success); }
.tp-card--partial { --tp-tone: var(--tp-warn); }
.tp-card--error { --tp-tone: var(--tp-danger); }

.tp-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 10px 9px 14px;
}

.tp-glyph {
  flex: none;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--tp-tone, var(--tp-accent));
  margin-top: -1px;
}

.tp-glyph svg { display: block; }

.tp-spinner {
  display: inline-block;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 22%, transparent);
  border-top-color: var(--tp-tone, var(--tp-accent));
  border-right-color: color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 65%, transparent);
  animation: tp-spin .82s linear infinite;
}

.tp-spinner--sm {
  width: 13px;
  height: 13px;
  border-width: 1.7px;
}

.tp-pause {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2.5px;
  background: color-mix(in srgb, var(--tp-tone, var(--tp-warn)) 14%, transparent);
  color: var(--tp-tone, var(--tp-warn));
}

.tp-pause i {
  display: block;
  width: 2.4px;
  height: 7px;
  border-radius: 2px;
  background: currentColor;
}

.tp-main {
  flex: 1 1 auto;
  min-width: 0;
}

.tp-titlerow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  min-height: 22px;
}

.tp-title {
  font-size: 13.5px;
  line-height: 21px;
  font-weight: 640;
  letter-spacing: .005em;
  color: var(--tp-text);
  white-space: nowrap;
}

.tp-count {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 19px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: .01em;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 82%, var(--tp-text));
  background: color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 11%, transparent);
  border: 1px solid color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 19%, transparent);
}

.tp-timer {
  flex: none;
  margin-left: 1px;
  font-size: 11.5px;
  line-height: 19px;
  font-weight: 550;
  letter-spacing: .03em;
  font-variant-numeric: tabular-nums;
  color: var(--tp-text-3);
  white-space: nowrap;
}

.tp-timer--live { color: var(--tp-text-2); }

.tp-focusline {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--tp-text-2);
}

.tp-focus-mark {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--tp-tone, var(--tp-accent));
  opacity: .9;
}

.tp-focus-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tp-focus-text--error { color: color-mix(in srgb, var(--tp-danger) 88%, var(--tp-text)); }
.tp-focus-text--prompt { color: var(--tp-text-2); }
.tp-focus-text--prompt::before { content: "“"; opacity: .55; }
.tp-focus-text--prompt::after { content: "”"; opacity: .55; }

.tp-actions {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 1px;
  margin-top: -2px;
}

.tp-iconbtn {
  appearance: none;
  -webkit-appearance: none;
  width: 27px;
  height: 27px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--tp-text-3);
  cursor: pointer;
  font: inherit;
  transition: background-color .16s ease, color .16s ease, transform .12s ease;
}

.tp-iconbtn:hover {
  background: var(--tp-soft);
  color: var(--tp-text);
}

.tp-iconbtn:active { transform: scale(.94); }

.tp-iconbtn:focus-visible,
.tp-capsule-main:focus-visible,
.tp-capsule-more:focus-visible,
.tp-menu-item:focus-visible {
  outline: 2px solid var(--tp-accent);
  outline-offset: 2px;
}

.tp-iconbtn svg { display: block; transition: transform .2s ease; }
.tp-iconbtn--collapsed svg { transform: rotate(-90deg); }

.tp-progress {
  position: relative;
  height: 3px;
  margin: 0 14px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--tp-text) 8%, transparent);
}

.tp-progress-fill {
  position: relative;
  display: block;
  height: 100%;
  min-width: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--tp-tone, var(--tp-accent)), color-mix(in srgb, var(--tp-accent-2) 72%, var(--tp-tone, var(--tp-accent))));
  transition: width .38s cubic-bezier(.2, .8, .2, 1);
  overflow: hidden;
}

.tp-progress-fill::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 15%, rgba(255, 255, 255, .55) 48%, transparent 80%);
  transform: translateX(-110%);
  animation: tp-shimmer 1.9s ease-in-out infinite;
}

.tp-card--success .tp-progress-fill,
.tp-card--partial .tp-progress-fill,
.tp-card--error .tp-progress-fill { background: var(--tp-tone); }
.tp-card--success .tp-progress-fill::after,
.tp-card--partial .tp-progress-fill::after,
.tp-card--error .tp-progress-fill::after { display: none; }

.tp-progress--indeterminate .tp-progress-fill {
  width: 34%;
  animation: tp-indeterminate 1.55s cubic-bezier(.45, .05, .35, .95) infinite;
  transition: none;
}

.tp-tasks {
  list-style: none;
  margin: 0;
  padding: 6px 7px 8px;
  display: flex;
  flex-direction: column;
  gap: 1px;
  max-height: 236px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--dsh-scrollbar-thumb, light-dark(rgba(80, 92, 118, .28), rgba(190, 200, 220, .24))) transparent;
}

.tp-tasks::-webkit-scrollbar,
.tp-process-list::-webkit-scrollbar,
.tp-pstep-pre::-webkit-scrollbar { width: 8px; height: 8px; }
.tp-tasks::-webkit-scrollbar-track,
.tp-process-list::-webkit-scrollbar-track,
.tp-pstep-pre::-webkit-scrollbar-track { background: transparent; }
.tp-tasks::-webkit-scrollbar-thumb,
.tp-process-list::-webkit-scrollbar-thumb,
.tp-pstep-pre::-webkit-scrollbar-thumb {
  border-radius: 999px;
  border: 2px solid transparent;
  background-clip: padding-box;
  background-color: var(--dsh-scrollbar-thumb, light-dark(rgba(80, 92, 118, .28), rgba(190, 200, 220, .24)));
}
.tp-tasks::-webkit-scrollbar-thumb:hover,
.tp-process-list::-webkit-scrollbar-thumb:hover,
.tp-pstep-pre::-webkit-scrollbar-thumb:hover {
  background-color: var(--dsh-scrollbar-thumb-hover, light-dark(rgba(80, 92, 118, .42), rgba(190, 200, 220, .38)));
}

.tp-task {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 6px 8px 6px 9px;
  border-radius: 9px;
  font-size: 12.5px;
  line-height: 19px;
  color: var(--tp-text);
  transition: background-color .2s ease, color .2s ease;
}

.tp-task--focus {
  background: linear-gradient(90deg, color-mix(in srgb, var(--tp-accent) 10%, transparent), color-mix(in srgb, var(--tp-accent) 2%, transparent) 72%, transparent);
  color: var(--tp-text);
}

.tp-task--focus::before {
  content: "";
  position: absolute;
  left: 0;
  top: 8px;
  bottom: 8px;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--tp-accent), var(--tp-accent-2));
}

.tp-task--completed { color: var(--tp-text-3); }

.tp-task-icon {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 1.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.tp-task-icon--pending {
  width: 13px;
  height: 13px;
  margin: 4.5px 1.5px 0;
  border-radius: 50%;
  border: 1.5px dashed color-mix(in srgb, var(--tp-text-3) 62%, transparent);
}

.tp-task-icon--running {
  width: 14px;
  height: 14px;
  margin-top: 2.5px;
  border-width: 1.8px;
  border-color: color-mix(in srgb, var(--tp-accent) 20%, transparent);
  border-top-color: var(--tp-accent);
  border-right-color: color-mix(in srgb, var(--tp-accent) 62%, transparent);
}

.tp-task-icon--done {
  border-radius: 50%;
  background: var(--tp-success);
  color: #fff;
  box-shadow: 0 2px 6px color-mix(in srgb, var(--tp-success) 28%, transparent);
}

.tp-task-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.tp-task--completed .tp-task-text {
  text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, var(--tp-text-3) 42%, transparent);
  text-decoration-thickness: 1px;
}

.tp-task-duration {
  flex: none;
  margin-top: 1.5px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--tp-soft);
  color: var(--tp-text-3);
  font-size: 10.5px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Automatic execution trace: thinking, replies, tool calls and raw outputs. */
.tp-process {
  padding: 8px 7px 6px;
}

.tp-tasks + .tp-process {
  border-top: 1px solid color-mix(in srgb, var(--tp-line) 72%, transparent);
}

.tp-process-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 7px 6px;
  min-height: 18px;
}

.tp-process-title {
  font-size: 10px;
  line-height: 16px;
  font-weight: 680;
  letter-spacing: .07em;
  color: var(--tp-text-2);
  text-transform: uppercase;
}

.tp-process-count {
  display: inline-flex;
  align-items: center;
  height: 17px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--tp-soft);
  color: var(--tp-text-3);
  font-size: 10px;
  line-height: 1;
  font-weight: 580;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.tp-process-state {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  line-height: 16px;
  font-weight: 620;
  letter-spacing: .04em;
  color: var(--tp-text-3);
  white-space: nowrap;
}

.tp-process-state i {
  display: block;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: .7;
}

.tp-process-state--live {
  color: color-mix(in srgb, var(--tp-accent) 82%, var(--tp-text));
}

.tp-process-state--live i {
  opacity: 1;
  animation: tp-dot 1.4s ease-in-out infinite;
}

.tp-process-list {
  list-style: none;
  margin: 0;
  padding: 0 1px 1px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 292px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--dsh-scrollbar-thumb, light-dark(rgba(80, 92, 118, .28), rgba(190, 200, 220, .24))) transparent;
}

.tp-pstep {
  position: relative;
  border-radius: 9px;
  transition: background-color .2s ease;
}

.tp-pstep--running {
  background: linear-gradient(90deg, color-mix(in srgb, var(--tp-accent) 9%, transparent), color-mix(in srgb, var(--tp-accent) 1.5%, transparent) 74%, transparent);
}

.tp-pstep--error {
  background: linear-gradient(90deg, color-mix(in srgb, var(--tp-danger) 7%, transparent), transparent 78%);
}

.tp-pstep--running::before {
  content: "";
  position: absolute;
  left: 0;
  top: 7px;
  bottom: 7px;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--tp-accent), var(--tp-accent-2));
}

.tp-pstep-toggle {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 5px 6px 5px 7px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
  transition: background-color .16s ease;
}

.tp-pstep-toggle:hover { background: var(--tp-soft); }

.tp-pstep-toggle:focus-visible {
  outline: 2px solid var(--tp-accent);
  outline-offset: -1px;
}

.tp-pstep-glyph {
  flex: none;
  width: 16px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--tp-success);
}

.tp-pstep--error .tp-pstep-glyph { color: var(--tp-danger); }

.tp-pstep-check {
  display: inline-flex;
  width: 15px;
  height: 15px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--tp-success);
  color: #fff;
  box-shadow: 0 1px 4px color-mix(in srgb, var(--tp-success) 24%, transparent);
}

.tp-pstep-check--thinking {
  background: color-mix(in srgb, var(--tp-accent) 14%, transparent);
  color: color-mix(in srgb, var(--tp-accent) 88%, var(--tp-text));
  box-shadow: none;
}

.tp-pstep-check--reply {
  background: color-mix(in srgb, var(--tp-accent-2) 17%, transparent);
  color: color-mix(in srgb, var(--tp-accent-2) 78%, var(--tp-text));
  box-shadow: none;
}

.tp-pstep-spinner {
  width: 13px;
  height: 13px;
  border-width: 1.7px;
  border-color: color-mix(in srgb, var(--tp-accent) 20%, transparent);
  border-top-color: var(--tp-accent);
  border-right-color: color-mix(in srgb, var(--tp-accent) 62%, transparent);
}

.tp-pstep-kind {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 18px;
  margin-top: 0;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--tp-soft);
  color: var(--tp-text-2);
  font-size: 10px;
  line-height: 1;
  font-weight: 660;
  letter-spacing: .03em;
  white-space: nowrap;
}

.tp-pstep-kind--thinking {
  background: color-mix(in srgb, var(--tp-accent) 9%, transparent);
  color: color-mix(in srgb, var(--tp-accent) 82%, var(--tp-text));
}

.tp-pstep-kind--reply {
  background: color-mix(in srgb, var(--tp-accent-2) 11%, transparent);
  color: color-mix(in srgb, var(--tp-accent-2) 78%, var(--tp-text));
}

.tp-pstep-kind--error {
  background: color-mix(in srgb, var(--tp-danger) 10%, transparent);
  color: color-mix(in srgb, var(--tp-danger) 84%, var(--tp-text));
}

.tp-pstep-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 1px 6px;
}

.tp-pstep-tool {
  flex: 0 1 auto;
  max-width: 48%;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--tp-soft);
  color: var(--tp-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  font-size: 10.5px;
  line-height: 17px;
  font-weight: 560;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tp-pstep-preview {
  flex: 1 1 140px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--tp-text-2);
  font-size: 11.5px;
  line-height: 18px;
}

.tp-pstep--running .tp-pstep-preview--live { color: var(--tp-text); }

.tp-pstep--error .tp-pstep-preview {
  color: color-mix(in srgb, var(--tp-danger) 82%, var(--tp-text));
}

.tp-pstep-duration {
  flex: none;
  margin-top: 1px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--tp-soft);
  color: var(--tp-text-3);
  font-size: 10px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.tp-pstep-caret {
  flex: none;
  width: 15px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--tp-text-3);
}

.tp-pstep-caret svg {
  display: block;
  transform: rotate(-90deg);
  transition: transform .18s ease;
}

.tp-pstep--open .tp-pstep-caret svg { transform: rotate(0deg); }

.tp-pstep-body {
  margin: 1px 7px 7px 30px;
  padding: 8px 10px 9px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border: 1px solid color-mix(in srgb, var(--tp-line) 72%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--tp-text) 3.2%, transparent);
}

.tp-pstep-section { min-width: 0; }

.tp-pstep-section-label {
  margin-bottom: 3px;
  font-size: 10px;
  line-height: 15px;
  font-weight: 650;
  letter-spacing: .05em;
  color: var(--tp-text-3);
}

.tp-pstep-pre {
  margin: 0;
  padding: 0;
  max-height: 220px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  tab-size: 2;
  border: 0;
  background: transparent;
  color: var(--tp-text-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "PingFang SC", "Microsoft YaHei", monospace;
  font-size: 11.5px;
  line-height: 18px;
  font-weight: 450;
  scrollbar-width: thin;
}

.tp-pstep-pre:focus-visible {
  outline: 2px solid var(--tp-accent);
  outline-offset: 2px;
  border-radius: 4px;
}

.tp-pstep-section--error .tp-pstep-pre,
.tp-pstep-section--error .tp-pstep-section-label { color: color-mix(in srgb, var(--tp-danger) 86%, var(--tp-text)); }

.tp-pstep-runninghint {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  line-height: 17px;
  color: var(--tp-text-3);
}

.tp-cap-count--steps { font-weight: 560; }

.tp-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px 9px;
  border-top: 1px solid color-mix(in srgb, var(--tp-line) 72%, transparent);
  font-size: 11px;
  line-height: 16px;
  color: var(--tp-text-3);
}

.tp-foot-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tp-queued {
  flex: none;
  margin-left: auto;
  padding: 1px 7px;
  border-radius: 999px;
  color: color-mix(in srgb, var(--tp-accent) 84%, var(--tp-text));
  background: color-mix(in srgb, var(--tp-accent) 9%, transparent);
  white-space: nowrap;
}

.tp-foot-toggle {
  appearance: none;
  -webkit-appearance: none;
  flex: none;
  margin-left: auto;
  padding: 2px 5px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--tp-text-3);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .16s ease, color .16s ease;
}

.tp-queued + .tp-foot-toggle { margin-left: 0; }
.tp-foot-toggle:hover { background: var(--tp-soft); color: var(--tp-text-2); }
.tp-foot-toggle:focus-visible { outline: 2px solid var(--tp-accent); outline-offset: 1px; }

.tp-bar-enter { animation: tp-rise .26s cubic-bezier(.2, .8, .2, 1); }

.tp-capsule-wrap {
  position: fixed;
  left: 50%;
  bottom: var(--tp-bar-bottom, 16px);
  transform: translateX(-50%);
  z-index: 2147483000;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  max-width: calc(100vw - 24px);
  pointer-events: none;
}

.tp-capsule-wrap > * { pointer-events: auto; }

.tp-capsule {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  max-width: 100%;
  padding: 4px;
  color: var(--tp-text);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 7%, transparent), transparent),
    var(--tp-panel);
  border: 1px solid color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 18%, var(--tp-line));
  border-radius: 999px;
  box-shadow: var(--tp-shadow), inset 0 1px 0 light-dark(rgba(255, 255, 255, .6), rgba(255, 255, 255, .05));
  backdrop-filter: var(--tp-blur);
  -webkit-backdrop-filter: var(--tp-blur);
}

.tp-capsule--active { --tp-tone: var(--tp-accent); }
.tp-capsule--waiting { --tp-tone: var(--tp-warn); }
.tp-capsule--success { --tp-tone: var(--tp-success); }
.tp-capsule--partial { --tp-tone: var(--tp-warn); }
.tp-capsule--error { --tp-tone: var(--tp-danger); }

.tp-capsule-main {
  appearance: none;
  -webkit-appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  height: 28px;
  padding: 0 9px 0 7px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--tp-text);
  font: inherit;
  font-size: 12px;
  font-weight: 570;
  line-height: 1;
  cursor: pointer;
  transition: background-color .16s ease;
}

.tp-capsule-main:hover { background: var(--tp-soft); }

.tp-cap-glyph {
  flex: none;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--tp-tone, var(--tp-accent));
}

.tp-cap-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tp-tone, var(--tp-accent));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 16%, transparent);
  animation: tp-dot 1.8s ease-in-out infinite;
}

.tp-cap-label {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tp-cap-track {
  flex: none;
  width: 58px;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--tp-text) 10%, transparent);
}

.tp-cap-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--tp-tone, var(--tp-accent)), color-mix(in srgb, var(--tp-accent-2) 65%, var(--tp-tone, var(--tp-accent))));
  transition: width .35s cubic-bezier(.2, .8, .2, 1);
}

.tp-capsule--success .tp-cap-fill,
.tp-capsule--partial .tp-cap-fill,
.tp-capsule--error .tp-cap-fill { background: var(--tp-tone); }
.tp-cap-fill--indeterminate { width: 35% !important; animation: tp-indeterminate 1.55s ease-in-out infinite; }

.tp-cap-count {
  flex: none;
  font-variant-numeric: tabular-nums;
  font-weight: 620;
  color: color-mix(in srgb, var(--tp-tone, var(--tp-accent)) 66%, var(--tp-text));
}

.tp-cap-timer {
  flex: none;
  font-variant-numeric: tabular-nums;
  letter-spacing: .02em;
  font-weight: 520;
  color: var(--tp-text-3);
}

.tp-capsule-more {
  appearance: none;
  -webkit-appearance: none;
  flex: none;
  width: 26px;
  height: 26px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--tp-text-3);
  cursor: pointer;
  transition: background-color .16s ease, color .16s ease;
}

.tp-capsule-more:hover,
.tp-capsule-more[aria-expanded="true"] {
  background: var(--tp-soft);
  color: var(--tp-text);
}

.tp-menu {
  min-width: 190px;
  padding: 5px;
  background: var(--tp-panel);
  border: 1px solid var(--tp-line);
  border-radius: 12px;
  box-shadow: var(--tp-shadow);
  backdrop-filter: var(--tp-blur);
  -webkit-backdrop-filter: var(--tp-blur);
  animation: tp-rise .16s ease-out;
}

.tp-menu-item {
  appearance: none;
  -webkit-appearance: none;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--tp-text);
  font: inherit;
  font-size: 12px;
  font-weight: 520;
  line-height: 18px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.tp-menu-item:hover { background: var(--tp-soft); }
.tp-menu-item svg { flex: none; color: var(--tp-text-2); }

.tp-sr {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: -1px !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}

@keyframes tp-spin { to { transform: rotate(360deg); } }

@keyframes tp-shimmer {
  0% { transform: translateX(-110%); }
  55%, 100% { transform: translateX(220%); }
}

@keyframes tp-indeterminate {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(310%); }
}

@keyframes tp-rise {
  from { opacity: 0; transform: translateY(5px) scale(.992); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes tp-dot {
  0%, 100% { transform: scale(1); opacity: .95; }
  50% { transform: scale(.72); opacity: .6; }
}

@keyframes tp-pop {
  0% { transform: scale(.7); opacity: 0; }
  70% { transform: scale(1.06); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.tp-pop { animation: tp-pop .28s cubic-bezier(.3, 1.4, .5, 1); transform-origin: center; }

@media (max-width: 560px) {
  .tp-card { border-radius: 14px; }
  .tp-head { padding: 11px 8px 8px 11px; gap: 8px; }
  .tp-progress { margin: 0 11px; }
  .tp-foot { padding: 7px 11px 8px; }
  .tp-cap-label { max-width: 116px; }
  .tp-cap-track { width: 40px; }
  .tp-cap-timer { font-size: 11px; }
}

@media (prefers-reduced-motion: reduce) {
  .tp-card,
  .tp-capsule,
  .tp-menu,
  .tp-pop,
  .tp-card *,
  .tp-capsule-wrap * {
    animation-duration: .001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .001ms !important;
  }
  .tp-spinner { animation: none; border-right-color: var(--tp-tone, var(--tp-accent)); }
  .tp-progress-fill::after,
  .tp-cap-dot { animation: none; }
  .tp-progress--indeterminate .tp-progress-fill,
  .tp-cap-fill--indeterminate { animation: none; transform: none; }
}
`

/** Inject styles once into the document head; safe to call repeatedly. */
export function injectStyles(): void {
  if (typeof document === 'undefined') return
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = PULSE_CSS
  document.head.appendChild(style)
}
