export type DailyDecisionKind = 'continue' | 'simplify' | 'replace' | 'clarify';
export type DailyDecision = {
  decision: DailyDecisionKind;
  fit: { obstacle: string; preserved_need: string; stated_cause?: string | null; mechanism?: string; time_budget_seconds: number | null; duration_seconds: number | null };
  reason: string;
  pattern: string;
  meaning: string;
  action: string;
  why: string;
};
export type CurrentExperiment = { id?: string; behavior: string; status: string; updated_at?: string };

export type DailyDecisionOptions = {
  // The app replaces the model's pattern with a grounded one; count what is actually shown.
  publishedPattern?: string | null;
  // Text the person wrote (reports and check-in notes). A stated cause must come from here.
  userText?: string;
};
export type DailyDecisionValidation = { ok: true; value: DailyDecision } | { ok: false; problem: string };

export const DAILY_VISIBLE_WORD_LIMIT = 90;
// Count words, not punctuation tokens such as a spaced em dash.
export const countWords = (text: string) => text.split(/\s+/).filter(token => /[\p{L}\p{N}]/u.test(token)).length;
const normalized = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

// Validate a model's decision, never choose a behavior on its behalf.
export function validateDailyDecision(text: string | null, current: CurrentExperiment | null, options: DailyDecisionOptions = {}): DailyDecisionValidation {
  const fail = (problem: string): DailyDecisionValidation => ({ ok: false, problem });
  if (!text) return fail('No submit_daily_coaching call was returned.');
  let value: Record<string, unknown>;
  try { value = JSON.parse(text); } catch { return fail('The tool input was not valid JSON.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('The tool input was not an object.');
  if (!['continue', 'simplify', 'replace', 'clarify'].includes(String(value.decision))) return fail('decision must be continue, simplify, replace or clarify.');
  for (const key of ['reason', 'pattern', 'meaning', 'action', 'why']) {
    if (typeof value[key] !== 'string' || !value[key].trim() || value[key].length > 500) return fail(`${key} must be a non-empty string under 500 characters.`);
    value[key] = (value[key] as string).trim();
  }
  const result = value as DailyDecision;
  const fit=result.fit;
  if (!fit || typeof fit !== 'object' || typeof fit.obstacle !== 'string' || typeof fit.preserved_need !== 'string') return fail('fit.obstacle and fit.preserved_need are required strings.');
  for (const n of [fit.time_budget_seconds,fit.duration_seconds]) if(n!==null && (!Number.isInteger(n)||n<=0||n>86400)) return fail('Time fields must be null or a positive whole number of seconds.');
  if (result.decision!=='clarify' && fit.time_budget_seconds!==null
    && (fit.duration_seconds===null || fit.duration_seconds>fit.time_budget_seconds)) return fail('duration_seconds must be set and must not exceed time_budget_seconds.');
  // Optional for historical outputs; enforced whenever the model supplies it.
  if (fit.stated_cause !== undefined && fit.stated_cause !== null) {
    if (typeof fit.stated_cause !== 'string' || !fit.stated_cause.trim()) return fail('fit.stated_cause must be a quote or null.');
    if (options.userText !== undefined && !normalized(options.userText).includes(normalized(fit.stated_cause)))
      return fail('fit.stated_cause is not something the person wrote. Quote their words exactly, or use null and do not name a cause in why.');
  }
  const shownPattern = options.publishedPattern ?? result.pattern;
  const words = countWords([shownPattern, result.meaning, result.action, result.why].join(' '));
  if (words > DAILY_VISIBLE_WORD_LIMIT) {
    const parts = {meaning: countWords(result.meaning), action: countWords(result.action), why: countWords(result.why)};
    return fail(`The visible card was ${words} words; the limit is ${DAILY_VISIBLE_WORD_LIMIT}. meaning=${parts.meaning}, action=${parts.action}, why=${parts.why}. Cut repetition, especially in why and meaning.`);
  }
  // An explicit "continue" must refer to the saved behavior, not disguise a change.
  if (result.decision === 'continue' && current && result.action !== current.behavior) return fail('A continue decision must copy the current behavior exactly as action.');
  if (result.decision === 'simplify' && !current) return fail('simplify requires a current experiment; use replace.');
  if (boundedDailyAction(result).length > 500) return fail('action is too long.');
  return { ok: true, value: result };
}

export function parseDailyDecision(text: string | null, current: CurrentExperiment | null, options: DailyDecisionOptions = {}): DailyDecision | null {
  const checked = validateDailyDecision(text, current, options);
  return checked.ok ? checked.value : null;
}

// The single retry tells the model what failed instead of resampling blind.
export function dailyDecisionRetryMessage(message: string, problem: string): string {
  return `${message}\n\nYour previous submit_daily_coaching call was rejected: ${problem} Submit one corrected call.`;
}

export function boundedDailyAction(decision: DailyDecision): string {
  if(decision.decision==='clarify'||decision.decision==='continue'||decision.fit.time_budget_seconds===null) return decision.action;
  const seconds=decision.fit.duration_seconds!;
  const duration=seconds%60===0 ? `${seconds/60} minute${seconds===60?'':'s'}` : `${seconds} seconds`;
  return `${decision.action.replace(/[.!]$/, '')}. Stop after ${duration}.`;
}

export const DAILY_DECISION_INSTRUCTIONS = `Submit one submit_daily_coaching tool call: fit first (described below), then these fields:
{"decision":"continue|simplify|replace|clarify","reason":"brief evidence-based explanation of the choice","pattern":"one short sentence","meaning":"one short sentence","action":"one feasible behavior OR one essential clarifying question","why":"one short sentence grounded in relevant current context"}.
Fill fit first, before writing any visible sentence. fit.obstacle is the unwanted behavior or practical barrier the person wants to change (for example, what they do in bed), never the constraint they must keep; put the constraint in fit.preserved_need. fit.stated_cause is the cause of that obstacle in the person's own words, copied exactly from their reports or notes, or null if they did not say why it happens. Do not infer a cause from a related fact, a setting they mention, or general knowledge. fit.mechanism says, in plain words, how the action makes fit.obstacle harder or less likely while keeping fit.preserved_need possible; it may rely only on fit.stated_cause and facts the person gave. Then test it: if the person followed the action exactly, could they still do the obstacle just as easily? If so, choose a different action. Silencing or filtering notifications removes external prompts but leaves deliberate, self-started use unchanged, so it is not a mechanism for that unless the person said prompts start it. When they keep a device nearby for a need, prefer friction or a boundary on the unwanted use itself. Describe a device setting only by what it plainly does; do not claim it does more. Present uncertain benefits as a small experiment.
Extract an explicit time budget in seconds, or null if none is stated; never invent a budget. When there is a budget, supply duration_seconds at or below it. For a new timed action, name the activity without a duration: the app appends an explicit stop time. Choose an activity that can usefully stop at that time.
why must not name any cause other than fit.stated_cause.
Length: the app shows its own measured sleep pattern and its own caution about sparse data, so do not repeat score numbers or "one night cannot show a trend" in meaning or why. Write meaning in 15 words or fewer, action in 25 or fewer, why in 20 or fewer, each one sentence. why gives the person's reported reason for this choice in one clause; do not restate the action, the pattern or preserved_need. The app rejects a card over 90 words. Keep reason to one sentence under 30 words: a factual audit summary, not a reasoning transcript.
Choose the decision using judgment, not keywords, a fixed number of nights, or a preset action for a type of person:
- continue: the current experiment still fits and is useful or deserves a fair trial. With a current_daily_experiment, copy its behavior exactly as action. Unrelated life changes alone do not require a new experiment.
- simplify: preserve the useful intent but reduce burden to fit the person's current constraints.
- replace: the prior behavior no longer fits, was unhelpful, or another approach better addresses current needs. Also use this when choosing an initial experiment.
- clarify: one missing fact materially changes what is feasible or safe. Ask one short question as action; do not invent a schedule or prescribe an experiment until answered. Do not ask questions just to defer a decision you have enough information to make.
Recent corrections override outdated circumstances. A saved experiment is evidence, not a requirement to keep unsuitable advice. Reported benefit favors continuity; infeasibility or harm favors adaptation. Do not equate a resolved event with ongoing stress or new free time.
A completed, partial or skipped record describes what actually happened; it is never rewritten. You can still recommend a different next step. Do not ask the user to repeat a completed task as though it had not happened.
The system will publish your action without substituting a previous behavior. Base it on current reports, constraints, preferences, relevant history and uncertainty. Mention only context necessary to explain the recommendation.`;

export const DAILY_DECISION_TOOL = {
  name: 'submit_daily_coaching',
  description: 'Submit the selected coaching decision and concise card. This formats a recommendation; it does not execute external actions.',
  input_schema: {
    type: 'object', additionalProperties: false,
    required: ['fit','decision','reason','pattern','meaning','action','why'],
    properties: {
      fit: {type:'object',additionalProperties:false,required:['obstacle','preserved_need','stated_cause','mechanism','time_budget_seconds','duration_seconds'],description:'Fill this first. It plans the action; it is not shown to the person.',properties:{
        obstacle:{type:'string',description:'The unwanted behavior or practical barrier the person wants to change. Never the constraint they must keep.'},
        preserved_need:{type:'string',description:'A required ability, obligation or preference that the action must preserve; empty if none is stated.'},
        stated_cause:{type:['string','null'],description:'Why the obstacle happens, copied exactly from the person\'s reports or notes. null if they did not say. Never inferred.'},
        mechanism:{type:'string',description:'How the action makes the obstacle harder or less likely, using only stated_cause and facts the person gave.'},
        time_budget_seconds:{type:['integer','null'],description:'Explicit available time in seconds; null when not stated.'},
        duration_seconds:{type:['integer','null'],description:'Planned activity duration, within the explicit budget; null only without a budget or for clarification.'},
      }},
      decision: {type:'string',enum:['continue','simplify','replace','clarify']},
      reason: {type:'string',maxLength:500,description:'One short sentence, under 30 words, stating the reported evidence for this decision. Do not infer causes from a score.'},
      pattern: {type:'string',maxLength:500,description:'One short factual sentence. The app usually replaces it with a measured pattern.'},
      meaning: {type:'string',maxLength:500,description:'At most 15 words on what the reported evidence suggests for the choice. Do not repeat scores or sparse-data cautions.'},
      action: {type:'string',maxLength:500,description:'At most 25 words: one feasible behavior or essential question. Copy the current behavior exactly when continuing it.'},
      why: {type:'string',maxLength:500,description:'At most 20 words citing the person\'s reported reason. Names no cause except fit.stated_cause.'},
    },
  },
};
// One structured decision; deliberation trials did not justify their added latency.
export const dailyDecisionToolChoice = {type:'tool',name:'submit_daily_coaching',disable_parallel_tool_use:true};
export const DAILY_DECISION_GENERATION = {max_tokens:1200};
export function dailyDecisionOutput(response: {content?: Array<{type:string;name?:string;input?:unknown}>;stop_reason?:string}): string | null {
  if (response.stop_reason !== 'tool_use') return null;
  const calls=response.content?.filter(block=>block.type==='tool_use') ?? [];
  return calls.length===1 && calls[0].name===DAILY_DECISION_TOOL.name ? JSON.stringify(calls[0].input) : null;
}
