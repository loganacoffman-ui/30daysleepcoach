import { expect, it } from 'vitest';
import { parseDailyDecision } from '../supabase/functions/_shared/dailyDecision';
const current = {behavior:'Read one page.',status:'committed'};
const answer = (decision='replace',action='Put the phone out of reach.') => JSON.stringify({decision,fit:{obstacle:'Scrolling',preserved_need:'',time_budget_seconds:null,duration_seconds:null},reason:'User reports scrolling delays sleep.',pattern:'You reported tiredness.',meaning:'The bedtime routine is difficult.',action,why:'You want to stop scrolling.'});
it('accepts model decisions without substituting the previous action',()=>{
 for(const decision of ['simplify','replace','clarify']) expect(parseDailyDecision(answer(decision),current)?.action).toBe('Put the phone out of reach.');
 expect(parseDailyDecision(answer('continue',current.behavior),current)?.decision).toBe('continue');
});
it('rejects malformed or contradictory decisions instead of silently retaining stale advice',()=>{
 for(const raw of ['invalid','null','[]',answer('invented'),answer('continue')]) expect(parseDailyDecision(raw,current)).toBeNull();
 expect(parseDailyDecision(answer('simplify'),null)).toBeNull();
});

it('requires one complete structured result, rejecting truncated or unexpected tool calls',async()=>{
 const {dailyDecisionOutput}=await import('../supabase/functions/_shared/dailyDecision');
 const block={type:'tool_use',name:'submit_daily_coaching',input:JSON.parse(answer())};
 expect(dailyDecisionOutput({stop_reason:'tool_use',content:[block]})).toBe(answer());
 expect(dailyDecisionOutput({stop_reason:'max_tokens',content:[block]})).toBeNull();
 expect(dailyDecisionOutput({stop_reason:'tool_use',content:[block,block]})).toBeNull();
 expect(dailyDecisionOutput({stop_reason:'tool_use',content:[{...block,name:'other'}]})).toBeNull();
});

it('rejects missing or excessive duration and renders a bounded activity without choosing it',async()=>{
 const {boundedDailyAction}=await import('../supabase/functions/_shared/dailyDecision');
 const value={...JSON.parse(answer()),action:'Listen to familiar music.',fit:{obstacle:'Too little wind-down time',preserved_need:'',time_budget_seconds:60,duration_seconds:60}};
 const parsed=parseDailyDecision(JSON.stringify(value),current)!;
 expect(boundedDailyAction(parsed)).toBe('Listen to familiar music. Stop after 1 minute.');
 for(const duration of [null,61,0,-1])expect(parseDailyDecision(JSON.stringify({...value,fit:{...value.fit,duration_seconds:duration}}),current)).toBeNull();
 expect(boundedDailyAction({...value,decision:'continue',action:current.behavior})).toBe(current.behavior);
});

it('counts the card the person actually sees and explains rejections for the retry',async()=>{
 const {validateDailyDecision,countWords,dailyDecisionRetryMessage}=await import('../supabase/functions/_shared/dailyDecision');
 expect(countWords('Keep calls reachable — videos harder.')).toBe(5);
 const long='word '.repeat(30).trim();
 const value={...JSON.parse(answer()),pattern:long,meaning:long,why:long};
 // 30+30+6+30 words with the model pattern; the app shows a short grounded pattern instead.
 expect(validateDailyDecision(JSON.stringify(value),current).ok).toBe(false);
 expect(validateDailyDecision(JSON.stringify(value),current,{publishedPattern:'You rated your sleep 65/100.'}).ok).toBe(true);
 const tooLong=validateDailyDecision(JSON.stringify({...value,action:long}),current,{publishedPattern:'Short.'});
 expect(tooLong.ok).toBe(false);
 if(!tooLong.ok){expect(tooLong.problem).toMatch(/91 words; the limit is 90/);expect(dailyDecisionRetryMessage('ctx',tooLong.problem)).toContain('rejected: The visible card was 91 words');}
});

it('rejects a stated cause the person never wrote, and accepts their own words',async()=>{
 const {validateDailyDecision}=await import('../supabase/functions/_shared/dailyDecision');
 const userText='Leaving my phone outside the bedroom stopped scrolling, but I now must answer urgent family calls overnight.';
 const withCause=(stated_cause:string|null)=>JSON.stringify({...JSON.parse(answer()),fit:{obstacle:'Scrolling in bed',preserved_need:'Urgent family calls',stated_cause,mechanism:'Adds steps before scrolling.',time_budget_seconds:null,duration_seconds:null}});
 const invented=validateDailyDecision(withCause('notification cues prompt scrolling'),current,{userText});
 expect(invented.ok).toBe(false);
 if(!invented.ok)expect(invented.problem).toMatch(/not something the person wrote/);
 expect(validateDailyDecision(withCause('Must answer urgent family calls'),current,{userText}).ok).toBe(true);
 expect(validateDailyDecision(withCause(null),current,{userText}).ok).toBe(true);
});

it('asks the model to plan fit before the visible card',async()=>{
 const {DAILY_DECISION_TOOL}=await import('../supabase/functions/_shared/dailyDecision');
 expect(Object.keys(DAILY_DECISION_TOOL.input_schema.properties)[0]).toBe('fit');
 expect(DAILY_DECISION_TOOL.input_schema.properties.fit.required).toEqual(expect.arrayContaining(['stated_cause','mechanism']));
});
