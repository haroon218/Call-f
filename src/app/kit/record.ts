import { Voice } from './voice';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, ApiError, Field } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row, fromLocal, money, toLocal, when, words } from '../core/util';
import { Col, Days, Drawer, Pairs, Pick, Rows, Week, Words } from './basic';
import { Cur } from './currency';
import { Filters } from './filters';
import { Many } from './many';
import { PhoneKeys } from './phonekeys';
import { SpecialDays } from './specialdays';

const EARNS: Record<string, string> = { deal_won: 'crm', bill_sent: 'crm', bill_paid: 'crm', meeting_held: 'crm', order_confirmed: 'robocall', order_delivered: 'robocall', chat_sale: 'meta|webchat|chatapps', call_success: 'calls|dialer' };
const RESULTS: [string, string][] = [['busy', 'Busy'], ['no_answer', 'No answer'], ['machine', 'Answering machine'], ['failed', 'Failed'], ['abandoned', 'Hung up in the queue'], ['hung_up', 'Hung up without a word']];
export const OPS: [string, string][] = [['eq', 'is'], ['ne', 'is not'], ['contains', 'contains'], ['starts', 'starts with'], ['gt', 'is more than'], ['lt', 'is less than'], ['set', 'has a value'], ['empty', 'is empty']];

/** What a JSON field looks like as a form. */
const JSONS: Record<string, { as: 'rows' | 'pairs' | 'words' | 'week' | 'conds' | 'keys' | 'special'; cols?: Col[]; blank?: Row; add?: string; names?: [string, string][]; numeric?: boolean; labels?: [string, string] }> = {
  'schedules.weekly': { as: 'week' },
  'schedules.holidays': { as: 'special' }, 'phone_keysets.keys': { as: 'keys' }, 'desk_phones.keys': { as: 'keys' },
  'robocall_templates.keys': { as: 'rows', add: 'Add key', blank: { key: '1', action: 'confirm', say: '' }, cols: [{ key: 'key', label: 'Key', width: '60px' }, { key: 'action', label: 'Does', kind: 'enum', width: '170px', options: [['confirm', 'Confirms the order'], ['cancel', 'Cancels the order'], ['change', 'Asks for a change'], ['agent', 'Talks to an agent'], ['pay', 'Gets a link to pay'], ['repeat', 'Hears it again']] }, { key: 'say', label: 'Then say (empty: standard text)', if: (r) => r['action'] !== 'repeat' }] },
  'shop_items.variants': { as: 'rows', add: 'Add option', blank: { id: '', name: '', price: 0, available: true, stock: null }, cols: [{ key: 'name', label: 'Option', hint: 'Large' }, { key: 'price', label: 'Price', kind: 'num', width: '110px' }, { key: 'stock', label: 'Stock', kind: 'num', width: '90px' }] },
  'ticket_rules.conds': { as: 'conds' }, 'ticket_targets.conds': { as: 'conds' },
  'ticket_targets.times': { as: 'rows', add: 'Add priority', blank: { priority: '', first: 8, next: 8, solve: 48 }, cols: [{ key: 'priority', label: 'Priority', kind: 'enum', width: '140px', options: [['urgent', 'Urgent'], ['high', 'High'], ['normal', 'Normal'], ['low', 'Low'], ['', 'All others']] }, { key: 'first', label: 'First answer', kind: 'num' }, { key: 'next', label: 'Next answers', kind: 'num' }, { key: 'solve', label: 'Solution', kind: 'num' }] },
  'ticket_targets.steps': { as: 'rows', add: 'Add step', blank: { at: 'late', minutes: 0, do: 'tell_lead', user_id: null }, cols: [{ key: 'minutes', label: 'Minutes', kind: 'num', width: '90px' }, { key: 'at', label: 'When', kind: 'enum', width: '120px', options: [['before', 'before'], ['late', 'too late']] }, { key: 'do', label: 'Do', kind: 'enum', options: [['tell_person', 'Tell the person'], ['tell_team', 'Tell the team'], ['tell_lead', 'Tell the lead of the team'], ['tell_user', 'Tell somebody else'], ['give_lead', 'Give it to the lead of the team'], ['give_user', 'Give it to somebody'], ['raise', 'Raise the priority']] }, { key: 'user_id', label: 'Person', kind: 'ref', ref: 'users', if: (r) => /_user$/.test(r['do']) }] },
  'risk_signs.conds': { as: 'conds' }, 'order_paths.conds': { as: 'conds' }, 'order_offers.conds': { as: 'conds' }, 'return_rules.conds': { as: 'conds' },
  'lead_rules.conds': { as: 'conds' }, 'lead_rules.people': { as: 'rows', add: 'Add person', blank: { user_id: null, weight: 1 }, cols: [{ key: 'user_id', label: 'Person', kind: 'ref', ref: 'users' }, { key: 'weight', label: 'Share', kind: 'num', width: '84px' }] },
  'booking_pages.questions': { as: 'rows', add: 'Add question', blank: { name: '', need: false }, cols: [{ key: 'name', label: 'Question' }, { key: 'need', label: 'Answer', kind: 'enum', width: '150px', options: [[true as any, 'Must be answered'], [false as any, 'If they like']] }] },
  'shift_kinds.parts': { as: 'rows', add: 'Add a break', blank: { name: 'Break', after: 120, minutes: 15 }, cols: [{ key: 'name', label: 'Name' }, { key: 'after', label: 'Minutes after the start', kind: 'num', width: '150px' }, { key: 'minutes', label: 'Length (minutes)', kind: 'num', width: '120px' }] },
  'shifts.parts': { as: 'rows', add: 'Add a break', blank: { name: 'Break', after: 120, minutes: 15 }, cols: [{ key: 'name', label: 'Name' }, { key: 'after', label: 'Minutes after the start', kind: 'num', width: '150px' }, { key: 'minutes', label: 'Length (minutes)', kind: 'num', width: '120px' }] },
  'boards.points': { as: 'rows', add: 'Add', blank: { what: null, points: 1 }, cols: [{ key: 'what', label: 'For each', kind: 'enum', options: [['calls_answered', 'Calls answered'], ['calls_made', 'Calls made and answered'], ['talk_minutes', 'Minutes on the phone'], ['callbacks_done', 'Callbacks done'], ['good_scores', 'Calls with a good score'], ['low_scores', 'Calls with a low score'], ['happy_calls', 'Calls with a happy customer'], ['shifts_in_time', 'Shifts begun in time'], ['chats_answered', 'Chats answered'], ['chat_stars', 'Chats with 4 or 5 stars'], ['tickets_solved', 'Tickets solved'], ['ticket_stars', 'Tickets with 4 or 5 stars'], ['deals_won', 'Deals won'], ['won_amount', 'Sales in thousands'], ['meetings_held', 'Meetings held'], ['visits_done', 'Visits made'], ['project_hours', 'Hours in projects'], ['tasks_done', 'Tasks done'], ['practice_passed', 'Practices passed']] }, { key: 'points', label: 'Points', kind: 'num', width: '100px' }] },
  'project_templates.steps': { as: 'rows', add: 'Add step', blank: { name: '', days: 7, share: 0, tasks: '' }, cols: [{ key: 'name', label: 'Step', kind: 'text', hint: 'Measure' }, { key: 'days', label: 'Days', kind: 'num', width: '84px' }, { key: 'share', label: '% of the price', kind: 'num', width: '112px' }, { key: 'tasks', label: 'Tasks, each on its own line', kind: 'long', below: true, hint: 'Agree on a day\nMeasure all rooms (3 h)' }] },
  'visit_kinds.steps': { as: 'rows', add: 'Add step', blank: { kind: 'check', label: '', need: false }, cols: [{ key: 'kind', label: 'What', kind: 'enum', width: '136px', options: [['check', 'Tick it off'], ['text', 'Write words'], ['number', 'Write a number'], ['choice', 'Choose one'], ['photo', 'Take a photo'], ['signature', 'Signature']] }, { key: 'label', label: 'Text', hint: 'For example: The shelf is tidy' }, { key: 'need', label: 'How important', kind: 'enum', width: '120px', options: [[false as any, 'If it fits'], [true as any, 'Needed']] }, { key: 'of', label: 'Answers', hint: 'The answers, with commas: Good, Needs work, Empty', below: true, if: (r) => r['kind'] === 'choice' }] },
  'qa_forms.criteria': { as: 'rows', add: 'Add question', blank: { label: '', max: 10, help: '', fatal: false }, cols: [{ key: 'label', label: 'Question', hint: 'Question, for example: Greets with the name of the company' }, { key: 'max', label: 'Points', kind: 'num', width: '84px' }, { key: 'fatal', label: 'No points', kind: 'enum', width: '150px', options: [[false as any, 'costs points'], [true as any, 'fails the call']] }, { key: 'help', label: 'How to judge', hint: 'How to judge it, for people and for the AI', below: true }] },
  'web_forms.fields': { as: 'words' },
  'wa_broadcasts.variables': { as: 'words' },
  'wa_templates.buttons': { as: 'rows', add: 'Add button', blank: { type: 'QUICK_REPLY', text: '' }, cols: [{ key: 'type', label: 'Kind', kind: 'enum', width: '130px', options: [['QUICK_REPLY', 'Quick reply'], ['URL', 'Website'], ['PHONE_NUMBER', 'Call']] }, { key: 'text', label: 'Text' }, { key: 'url', label: 'https://', if: (r) => r['type'] === 'URL' }, { key: 'phone_number', label: '+92', if: (r) => r['type'] === 'PHONE_NUMBER' }] },
  'ai_actions.inputs': { as: 'rows', add: 'Add value', blank: { name: '', about: '' }, cols: [{ key: 'name', label: 'Name', width: '150px' }, { key: 'about', label: 'What it is, for example the tracking number on the parcel' }] },
  'campaigns.questions': { as: 'rows', add: 'Add question', blank: { name: '', kind: 'text', options: '', need: false, into: '' }, cols: [{ key: 'name', label: 'Question', hint: 'For example: How many rooms?' }, { key: 'kind', label: 'Answer', kind: 'enum', width: '122px', options: [['text', 'Any words'], ['yes_no', 'Yes or no'], ['choice', 'One of these'], ['number', 'Number'], ['date', 'Date']] },
    { key: 'need', label: 'How important', kind: 'enum', width: '112px', options: [[false as any, 'If it fits'], [true as any, 'Needed']] }, { key: 'into', label: 'Save into the contact', head: true, kind: 'enum', width: '150px', options: [] }, { key: 'options', label: 'Choices', hint: 'The choices, with commas: 1 to 2, 3 to 5, more', below: true, if: (r) => r['kind'] === 'choice' }] },
  'campaigns.tries': { as: 'pairs', numeric: true, names: RESULTS, labels: ['Result', 'Most calls'], add: 'Add limit' },
  'campaigns.recycle': { as: 'pairs', numeric: true, names: RESULTS, labels: ['Result', 'Minutes'], add: 'Add rule' },
  'comm_plans.steps': { as: 'rows', add: 'Add step', blank: { from: null, rate: null }, cols: [{ key: 'from', label: 'From', kind: 'num' }, { key: 'rate', label: 'New rate', kind: 'num' }] },
  'comm_plans.goals': { as: 'rows', add: 'Add person', blank: { user_id: null, goal: null }, cols: [{ key: 'user_id', label: 'Person', kind: 'ref', ref: 'users' }, { key: 'goal', label: 'Goal', kind: 'num', width: '130px' }] },
  'users.skills': { as: 'pairs', numeric: true, labels: ['Skill', 'Level 1 to 5'], add: 'Add skill' },
  'organizations.custom': { as: 'pairs', labels: ['Name', 'Value'], add: 'Add field' }, 'deals.custom': { as: 'pairs', labels: ['Name', 'Value'], add: 'Add field' }, 'tickets.custom': { as: 'pairs', labels: ['Name', 'Value'], add: 'Add field' },
  'contacts.custom': { as: 'pairs', labels: ['Name', 'Value'], add: 'Add field' },
};

/** Better words for the choices of one field. */
/** The modules by their names. */
export const MODULES: Record<string, string> = { crm: 'CRM', calls: 'Call centre', telephony: 'Phone system', flows: 'Call flows', dialer: 'Auto dialer', robocall: 'Order confirmation', meta: 'Meta channels', outreach: 'Email, SMS and robo calls', ai: 'AI assistant', reports: 'Call history and quality' };
const INVOICE = { draft: 'Draft', open: 'Not paid', paid: 'Paid', void: 'Cancelled', returned: 'Given back' }, FOR = { plan: 'Plan', change: 'Change of the plan', topup: 'Balance', own: 'Other', numbers: 'Phone numbers', reseller: 'Customers of a reseller' };
export const SAYS: Record<string, Record<string, string>> = {
  'price_lists.who': { chosen: 'Customers that you choose', groups: 'Groups of contacts', everybody: 'Everybody' }, 'price_lists.base': { price: 'With the normal prices', cost: 'With what the products cost you', list: 'With another list', none: 'With nothing, only the prices you write' }, 'price_lists.state': { on: 'In use', later: 'Begins later', over: 'Over', off: 'Off' },
  'practice_cases.way': { both: 'On the phone or as a chat', call: 'Only on the phone', chat: 'Only as a chat' }, 'practice_cases.starts': { customer: 'The customer contacts you', us: 'Your colleague contacts the customer' }, 'practice_cases.mood': { calm: 'Calm', friendly: 'Friendly', hurried: 'In a hurry', unsure: 'Unsure', talkative: 'Talks a lot', suspicious: 'Does not trust you', bargaining: 'Wants it cheaper', angry: 'Angry' }, 'practice_cases.level': { easy: 'Easy: agrees soon', normal: 'Normal: one or two doubts', hard: 'Hard: agrees only when it is done well' },
  'comm_plans.what': { deal_won: 'Deals they win', bill_sent: 'Invoices they send', bill_paid: 'Money that arrives for their invoices', order_confirmed: 'Orders they confirm', order_delivered: 'Orders they confirm, when they are delivered', chat_sale: 'Orders in their chats', call_success: 'Calls that end with a success', meeting_held: 'Meetings that take place' }, 'comm_plans.pay': { percent: 'A percentage of the amount', fixed: 'A fixed amount for each one' }, 'comm_plans.step_by': { amount: 'The amount', count: 'The number', goal: 'How much of the goal is reached, in percent' }, 'comm_plans.every': { month: 'Month', quarter: 'Quarter', year: 'Year' },
  'visitors.way': { direct: 'Typed the address', ads: 'Ads', social: 'Social media', ai: 'AI answers', link: 'Other website', campaign: 'Own campaign' }, 'carts.status': { open: 'Still open', left: 'Left behind', empty: 'Emptied' },
  'web_forms.ask_ways': { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' },
  'custom_fields.kind': { text: 'Text', long: 'Long text', number: 'Number or amount', yes_no: 'Yes or no', choice: 'One of a list', choices: 'Several of a list', link: 'Web address', person: 'Person of your team', record: 'Link to another record', sum: 'Worked out from other fields' },
  'outreach_people.status': { pending: 'Waits', working: 'Now', no_answer: 'Not reached', skipped: 'Left out' }, 'outreach_people.choice': { yes: 'Yes', no: 'No', agent: 'Agent', sms: 'Wants a text', stop: 'No more calls', machine: 'Answering machine' }, 'sms.direction': { in: 'From the customer', out: 'To the customer' }, 'sms.status': { pending: 'Sending' },
  'plans.modules': MODULES, 'companies.modules': MODULES, 'news.modules': MODULES, 'invoices.status': INVOICE, 'platform_invoices.status': INVOICE, 'invoices.kind': FOR, 'platform_invoices.kind': FOR, 'companies.cycle': { month: 'Month', year: 'Year' },
  'platform_payments.status': { open: 'Not paid', check: 'Is the money here?', expired: 'Link is over', returned: 'Given back' }, 'signups.status': { new: 'Email not confirmed', waiting: 'Waits for you', open: 'Opened', refused: 'Refused' },
  'reward_moves.kind': { order: 'Order', back: 'Came back or cancelled', way: 'Other ways', friend: 'Brought a friend', level: 'New level', gift: 'Gift', hand: 'By hand', expired: 'Not used in time' }, 'reward_moves.state': { waiting: 'Waits', held: 'To decide', good: 'Counts', gone: 'Cancelled' }, 'reward_friends.state': { open: 'Has the code', ordered: 'Ordered', good: 'Counts', refused: 'No points' },
  'news.kind': { new: 'New', change: 'Changed', maintenance: 'Planned work', problem: 'Problem' }, 'news.who': { everyone: 'Everyone', admins: 'Only administrators' },
  'desk_phones.brand': { other: 'Other phone or app' },
  'projects.status': { open: 'In work', paused: 'Paused', done: 'Finished', cancelled: 'Cancelled' }, 'projects.billing': { none: 'Nothing, or it is charged elsewhere', steps: 'A price for the whole project, in parts', hours: 'For each hour' }, 'project_templates.billing': { none: 'Nothing, or it is charged elsewhere', steps: 'A price for the whole project, in parts', hours: 'For each hour' },
  'field_visits.status': { planned: 'Planned', there: 'There now', done: 'Done', nobody: 'Nobody there', missed: 'Did not happen', cancelled: 'Cancelled' }, 'field_visits.result': { good: 'Went well', later: 'Not yet', no: 'Not interested' }, 'visit_rhythms.who': { owner: 'The owner of the customer, or the person of the area', area: 'The person of the area, or the owner', user: 'Always the same person' },
  'return_rules.act': { approve: 'Yes', keep: 'Yes, and nothing has to come back', decline: 'No', review: 'A person decides' }, 'returns.wish': { refund: 'Money back', exchange: 'Another product', credit: 'Credit for the shop', keep: 'Keeps it for a part of the money' }, 'returns.state': { asked: 'Waits for a decision', approved: 'The customer sends it', sent: 'On its way back', arrived: 'Arrived', done: 'Finished' }, 'returns.source': { page: 'On the return page', chat: 'In the chat', person: 'By the team', api: 'Through the shop' }, 'parcel_cases.state': { ask: 'Waits for the customer', answered: 'The courier has to hear it', sent: 'The courier knows', done: 'Closed' }, 'parcel_cases.choice': { '': 'No answer yet', again: 'Bring it again', fetch: 'Collects it', refuse: 'Does not want it' }, 'parcel_cases.outcome': { '': 'Still open', delivered: 'Delivered', returned: 'Came back', closed: 'Closed by hand' },
  'order_paths.act': { call: 'Call the customer', confirm: 'Confirm it without a call', review: 'A person decides', cancel: 'Cancel it' }, 'order_paths.occasion': { new: 'A new order', undelivered: 'A parcel that could not be handed over' }, 'order_paths.ask_address': { bad: 'Only when something is missing', always: 'Always', never: 'Never' },
  'orders.status': { review: 'Waits for a decision', change_requested: 'Wants a change', agent: 'Wants a person' }, 'orders.delivery': { '': 'Not known', sent: 'On the way', failed: 'Not handed over', returned: 'Came back' }, 'orders.kind': { order: 'The order', undelivered: 'A parcel that was not handed over' }, 'orders.offer_state': { '': 'None', said: 'Offered', taken: 'Taken', declined: 'Not taken' }, 'orders.address_lacks': { words: 'more words', number: 'a house number', city: 'a known city', sense: 'a real address', address: 'the address' },
  'order_codes.status': { sent: 'Not entered yet', right: 'Entered', wrong: 'Wrong too often', expired: 'Too late', failed: 'Not reached' }, 'order_codes.way': { call: 'Phone call', whatsapp: 'WhatsApp' },
  'campaigns.mode': { preview: 'Preview: the agent looks first, then calls', progressive: 'Progressive: one call for each free agent', power: 'Power: a fixed number of calls for each free agent', predictive: 'Predictive: adjusts itself to the abandon limit', broadcast: 'Broadcast: plays a call flow, without agents', ai: 'AI agent: the AI talks with each person' },
  'campaigns.lead_order': { fewest: 'Who was called the fewest times', new: 'The newest people', old: 'The oldest people', score: 'The highest score of the contact', random: 'Anybody, by chance' }, 'campaigns.mix': { together: 'Call them as one big list', order: 'Call one list after the other', share: 'Share the calls between them' },
  'campaigns.alt_mode': { off: 'Do not call them', next: 'Try the next number at once, then wait', after: 'Try the next number when the tries of the first are used up' },
  'campaign_contacts.status': { pending: 'To call', dialing: 'Being called', done: 'Finished', failed: 'Not reached', dnc: 'Do not call' }, 'campaign_contacts.waits': { day: 'Called enough today', week: 'Called enough this week', talking: 'On another call' }, 'campaign_contacts.result': { hung_up: 'Hung up without a word', answered: 'Spoke to us', callback: 'Wants a callback', machine: 'Answering machine', busy: 'Busy', no_answer: 'No answer', bad_number: 'Wrong number', abandoned: 'No agent was free', double: 'In another list' },
  'ticket_teams.how': { none: 'Wait until somebody takes them', turns: 'Go to one person after the other', free: 'Go to the person with the fewest' }, 'ticket_boxes.how': { imap: 'We read the mailbox (IMAP)', forward: 'Your mail service forwards them' }, 'ticket_boxes.security': { tls: 'TLS (usually port 993)', starttls: 'STARTTLS (usually port 143)' }, 'tickets.status': { waiting: 'Waiting for the customer', hold: 'On hold', resolved: 'Solved' },
  'ticket_rules.sources': { person: 'Written by your team', email: 'Email', page: 'Support page', chat: 'Chat', call: 'Phone call', flow: 'Call flow', ai: 'AI', automation: 'Automation', api: 'Other system' },
  'boards.period': { day: 'Day', week: 'Week', month: 'Month', dates: 'Never, it runs from day to day' }, 'boards.show': { all: 'All names and points', top: 'The first three, and themselves', own: 'Only themselves' }, 'leaves.state': { asked: 'Waits for an answer', denied: 'Refused', cancelled: 'Taken back' },
  'alert_rules.what': { waiting: 'more callers wait than … people', wait: 'somebody waits longer than … seconds', in_time: 'fewer calls of today are answered in time than … %', lost: 'more callers of today hang up than … %', ready: 'fewer agents take calls than … people', away: 'more people with a shift are not signed in than … people', break: 'a break is longer than … minutes', wrapup: 'the work after a call is longer than … minutes', call: 'a call is longer than … minutes', busy: 'more calls come than … % of a usual half hour', chats: 'a chat waits for an answer longer than … minutes', numbers: 'fewer than … numbers may make automatic calls', phone: 'the phone system has a problem' },
  'qa_reviews.state': { open: 'Not checked', done: 'Checked', disputed: 'Not agreed' }, 'call_words.mode': { said: 'one of the words is said', missing: 'none of the words is said' }, 'call_words.side': { any: 'Anybody', customer: 'The customer', agent: 'We' }, 'call_words.directions': { inbound: 'Calls that come in', outbound: 'Calls that you make', internal: 'Calls between colleagues' }, 'qa_forms.directions': { inbound: 'Calls that come in', outbound: 'Calls that you make', internal: 'Calls between colleagues' },
  'lead_rules.how': { turns: 'In turns, by share', free: 'To the person with the fewest open leads' }, 'lead_rules.late': { next: 'Give it to the next person', tell: 'Only tell somebody' }, 'booking_pages.how': { turns: 'The person with the fewest bookings', guest: 'The person that the guest chooses' },
  'lead_rules.sources': { call: 'Phone call', whatsapp: 'WhatsApp', messenger: 'Messenger', instagram: 'Instagram', webchat: 'Website chat', sms: 'SMS', telegram: 'Telegram', own: 'Own channels', leadads: 'Lead ads', order: 'Order', email: 'Email to support', api: 'Website, booking page, API', manual: 'Added by hand', import: 'Import' }, 'meetings.kind': { phone: 'Phone call', busy: 'Not free (no guest)' }, 'booking_pages.place': { phone: 'Phone call: we call the guest' },
};
/** Headings inside long forms, above the field that they stand for. */
const HEADS: Record<string, string> = {
  'price_lists.base': 'The prices', 'price_lists.starts_on': 'When', 'comm_plans.everybody': 'Who', 'comm_plans.pay': 'How much', 'comm_plans.steps': 'More for more', 'comm_plans.most': 'Limits and time',
  'queues.strategy': 'Who gets the call', 'queues.welcome_audio_id': 'What callers hear', 'queues.max_wait_seconds': 'Limits', 'queues.wrapup_seconds': 'For the agent', 'queues.sla_seconds': 'Goals and warnings',
  'risk_signs.points': 'Then', 'order_offers.item': 'The product', 'order_offers.text': 'In the call', 'robocall_templates.address_text': 'When the address is asked for',
  'campaigns.window_start': 'When', 'campaigns.agent_id': 'What the AI does', 'campaigns.lead_order': 'Order', 'campaigns.max_attempts': 'How often', 'campaigns.caller_id': 'The call', 'dial_rules.max_per_day': 'How often, 0 means no limit', 'dial_lists.expires_on': 'Different from the campaign',
  'desk_phones.shared': 'Who uses it', 'desk_phones.keyset_id': 'Keys next to the display', 'page_groups.extensions': 'Who hears it', 'page_groups.who': 'Speaking', 'page_times.say': 'What the phones say', 'extensions.greeting_text': 'Voicemail greeting', 'extensions.intercom': 'Desk phones', 'schedules.holidays': 'Special days',
  'plans.price_year': 'More prices', 'plans.trial_days': 'At sign-up', 'plans.white_label': 'More', 'companies.cycle': 'Plan and price', 'companies.bill_name': 'On the invoice', 'companies.white_label': 'More', 'news.live': 'Where it is shown', 'news.starts_at': 'When', 'news.who': 'Who sees it', 'news.link': 'Link and email',
  'boards.people': 'Who', 'alert_rules.tell': 'Then', 'alert_rules.schedule_id': 'When',
  'qa_forms.auto': 'The AI', 'qa_forms.people': 'Then', 'call_words.queues': 'Which calls', 'call_words.tag': 'Then',
  'ticket_rules.sources': 'When', 'ticket_rules.kind_id': 'Then', 'ticket_targets.times': 'Times in hours, 0 means no limit', 'ticket_targets.steps': 'Before it is late, and after', 'ticket_targets.conds': 'Which tickets', 'ticket_boxes.host': 'The mailbox', 'ticket_boxes.mail_account_id': 'Tickets and answers',
  'lead_rules.sources': 'Which leads', 'lead_rules.people': 'Who gets them', 'lead_rules.minutes': 'Fast answers', 'booking_pages.people': 'Who', 'booking_pages.minutes': 'Times', 'booking_pages.place': 'Place', 'booking_pages.need_phone': 'What the guest fills in', 'booking_pages.remind': 'Before and after',
};
/** The languages of the computer voice. */
export const LANGS: [string, string][] = [['en', 'English'], ['ur', 'Urdu'], ['hi', 'Hindi'], ['ar', 'Arabic'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['tr', 'Turkish']];
const REMIND: [number, string][] = [[10, '10 minutes'], [30, '30 minutes'], [60, '1 hour'], [180, '3 hours'], [1440, '1 day'], [2880, '2 days'], [10080, '1 week']];

/** One input for one field of the schema. */
@Component({
  selector: 'sy-field', imports: [Voice, FormsModule, Cur, Filters, Many, Pick, Words, Rows, Pairs, Week, Days, PhoneKeys, SpecialDays, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let f = field(); @let ro = readonly();
    @if (f.kind === 'bool') {
      <label class="row"><input type="checkbox" [checked]="value()" [disabled]="ro" #b (change)="value.set(b.checked)"><span>{{ f.label }}</span></label>
    } @else {
      <label class="label" [attr.for]="id()">{{ f.label }}@if (f.req) {<span class="faint"> (required)</span>}</label>
      @switch (kind()) {
        @case ('long') { <textarea class="in" [id]="id()" [rows]="f.name === 'script' ? 7 : 4" [ngModel]="value() ?? ''" (ngModelChange)="value.set($event)" [disabled]="ro"></textarea> }
        @case ('enum') { <select class="in" [id]="id()" [ngModel]="value()" (ngModelChange)="value.set($event)" [disabled]="ro">@if (!f.req) { <option [ngValue]="null"></option> }@for (o of kinds(); track o) { <option [ngValue]="o">{{ f.own ? o : f.names?.[o] || says()[o] || (o | words) }}</option> }</select> }
        @case ('voice') { <sy-voice [value]="value() ?? ''" (valueChange)="value.set($event)" /> }
        @case ('cur') { <sy-cur [id]="id()" [(value)]="value" [disabled]="ro" /> }
        @case ('sum') { <output class="in sum" [id]="id()">{{ value() == null ? 'Worked out when you save' : (value() | money) }}</output> }
        @case ('ref') { <sy-pick [ref]="f.ref!" [id]="id()" [(value)]="value" [(text)]="text" [disabled]="ro" /> }
        @case ('tags') { <sy-words [id]="id()" [value]="value()" (valueChange)="value.set($event)" [options]="choices()" [names]="says()" [disabled]="ro" /> }
        @case ('many') { <sy-many [ref]="f.ref!" [id]="id()" [value]="value()" (valueChange)="value.set($event)" [disabled]="ro" /> }
        @case ('keys') { <sy-keys [value]="value()" (valueChange)="value.set($event)" /> }
        @case ('special') { <sy-special [value]="value()" (valueChange)="value.set($event)" /> }
        @case ('lang') { <select class="in" [id]="id()" [ngModel]="value() || ''" (ngModelChange)="value.set($event)" [disabled]="ro"><option value="">As the company</option>@for (l of langs; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select> }
        @case ('conds') { <sy-filters [res]="condRes()" [skip]="condSkip()" [conds]="value() ?? []" (condsChange)="value.set($event)" /> }
        @case ('weekdays') { <div class="row wrap">@for (n of names7; track n; let i = $index) { <label class="row"><input type="checkbox" [checked]="(value() ?? []).includes(i + 1)" [disabled]="ro" (change)="flip(i + 1)"><span>{{ n }}</span></label> }</div> }
        @case ('remind') { <div class="opts">@for (m of remind; track m[0]) { <label class="row"><input type="checkbox" [checked]="(value() ?? []).includes(m[0])" [disabled]="ro" (change)="flip(m[0])"><span>{{ m[1] }}</span></label> }</div> }
        @case ('ints') { <sy-days [value]="value()" (valueChange)="value.set($event)" /> }
        @case ('rows') { <sy-rows [value]="value()" (valueChange)="value.set($event)" [cols]="spec()!.cols!" [blank]="spec()!.blank!" [addLabel]="spec()!.add!" /> }
        @case ('pairs') { <sy-pairs [value]="value()" (valueChange)="value.set($event)" [names]="spec()!.names ?? []" [numeric]="!!spec()!.numeric" [nameLabel]="spec()!.labels![0]" [valueLabel]="spec()!.labels![1]" [addLabel]="spec()!.add!" /> }
        @case ('week') { <sy-week [value]="value()" (valueChange)="value.set($event)" /> }
        @case ('json') { <textarea class="in mono" rows="6" [id]="id()" [ngModel]="raw()" (ngModelChange)="typed($event)" [disabled]="ro"></textarea>@if (badJson()) { <p class="err">This is not valid JSON.</p> } }
        @case ('ts') { <input class="in" type="datetime-local" [id]="id()" [ngModel]="local()" (ngModelChange)="value.set($event ? toIso($event) : null)" [disabled]="ro"> }
        @default { <input class="in" [id]="id()" [type]="type()" [step]="f.kind === 'num' ? 'any' : null" [attr.min]="f.min || null" [attr.max]="f.max || null" [placeholder]="f.kind === 'secret' && set() ? 'Saved. Type to replace it.' : ''" [autocomplete]="f.kind === 'secret' || f.kind === 'virtual' ? 'new-password' : 'off'" [ngModel]="value()" (ngModelChange)="put($event)" [disabled]="ro"> }
      }
    }
    @if (error()) { <p class="err">{{ error() }}</p> } @else if (f.help) { <p class="help">{{ f.help }}</p> }`,
})
export class FieldInput {
  private api = inject(Api);
  field = input.required<Field>();
  res = input('');
  value = model<any>();
  text = model('');
  error = input('');
  readonly = input(false);
  set = input(false);
  says = computed(() => SAYS[this.res() + '.' + this.field().name] ?? {}); remind = REMIND; langs = LANGS; flip(n: number) { const l: number[] = this.value() ?? []; this.value.set(l.includes(n) ? l.filter((x) => x !== n) : [...l, n]); }
  id = computed(() => 'f-' + this.res() + '-' + this.field().name);
  spec = computed(() => { const s = JSONS[this.res() + '.' + this.field().name]; if (this.res() === 'campaigns' && this.field().name === 'questions') return { ...s, cols: s.cols!.map((c) => (c.key === 'into' ? { ...c, options: this.into() } : c)) }; return this.res() + '.' + this.field().name !== 'boards.points' ? s : { ...s, cols: s.cols!.map((c) => (c.options ? { ...c, options: c.options.filter((o) => this.api.mod(POINTS[o[0]] ?? 'calls|dialer')) } : c)) }; });
  kind = computed(() => (this.res() === 'practice_cases' && this.field().name === 'voice' ? 'voice' : this.field().own === 'sum' ? 'sum' : /^(billing_)?currency$/.test(this.field().name) && this.field().kind === 'text' ? 'cur' : this.field().kind === 'json' ? this.spec()?.as === 'words' ? 'tags' : this.spec()?.as ?? 'json' : this.field().kind === 'ints' && this.field().ref ? 'many' : this.field().name === 'remind' ? 'remind' : (/^(shift_kinds|page_times)$/.test(this.res()) && this.field().name === 'days') || this.field().name === 'weekdays' ? 'weekdays' : /^(greeting_lang|lang)$/.test(this.field().name) && /^(extensions|page_times)$/.test(this.res()) ? 'lang' : this.field().kind)); names7 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  condRes = computed(() => (/^(risk_signs|order_)/.test(this.res()) ? 'orders' : this.res() === 'return_rules' ? 'returns' : this.res().startsWith('ticket') ? 'tickets' : 'contacts'));
  /** What is not known yet at the moment when an order is judged. */
  condSkip = computed(() => (this.condRes() === 'returns' ? ['state', 'note', 'created_at', 'order_no'] : this.condRes() !== 'orders' ? [] : ['status', 'attempts', 'next_attempt_at', 'decided_at', 'decided_by', 'created_at', 'hold', 'delivery', 'delivery_at', 'delivery_note', 'note', 'old_address', 'path_id', 'offer_state', 'offer_amount', 'paid', 'number', ...(this.res() === 'risk_signs' ? ['risk', 'kind'] : [])]));
  choices = computed(() => { const k = this.res() + '.' + this.field().name; return this.field().own ? this.field().enum ?? [] : k === 'web_forms.ask_ways' || k === 'lead_rules.sources' || k === 'ticket_rules.sources' || k.endsWith('s.directions') ? Object.keys(SAYS[k]) : k === 'webhooks.events' ? this.api.schema()?.events ?? [] : k === 'api_keys.scopes' ? this.api.schema()?.scopes ?? [] : k.endsWith('.modules') ? ['crm', 'calls', 'telephony', 'flows', 'dialer', 'robocall', 'meta', 'ai', 'reports'] : []; });
  type = computed(() => ({ int: 'number', num: 'number', date: 'date', time: 'time', email: 'email', phone: 'tel', secret: 'password', virtual: 'password' } as Row)[this.field().kind] ?? 'text');
  /** Where a call can go: only to what this company has. */
  /** Fields of a contact that an answer can fill. */
  private into = computed<[string, string][]>(() => [['', 'Only here'], ...(this.api.def('contacts')?.fields ?? []).filter((f) => (f.own ? !['person', 'record', 'sum'].includes(f.own) : ['email', 'city', 'organization', 'address', 'job_title'].includes(f.name))).map((f) => [f.name, f.label] as [string, string])]);
  kinds = computed(() => { const f = this.field(), all = f.enum ?? []; if (this.res() === 'campaigns' && f.name === 'mode') return all.filter((o) => o !== 'ai' || o === this.value() || this.api.mod('ai')); return /^(dest|else)_type$/.test(f.name) ? all.filter((o) => o === this.value() || !GOES[o] || this.api.has(GOES[o])) : this.res() === 'alert_rules' && f.name === 'what' ? all.filter((o) => o === this.value() || this.api.mod(ALERTS[o] ?? 'calls')) : this.res() === 'comm_plans' && f.name === 'what' ? all.filter((o) => o === this.value() || this.api.mod(EARNS[o])) : all; });
  badJson = signal(false);
  private typedText = signal<string | null>(null);
  raw = computed(() => this.typedText() ?? JSON.stringify(this.value() ?? null, null, 2));
  typed(t: string) { this.typedText.set(t); try { this.value.set(JSON.parse(t)); this.badJson.set(false); } catch { this.badJson.set(true); } }
  local = computed(() => { const v = this.value(); return v ? toLocal(v) : ''; });
  toIso = fromLocal;
  put(v: any) { this.value.set(this.type() === 'number' ? (v === '' || v === null ? null : Number(v)) : v); }
}

/** The modules that things to count and to watch belong to. */
const POINTS: Record<string, string> = { good_scores: 'reports', low_scores: 'reports', happy_calls: 'ai+reports', chats_answered: 'meta', chat_stars: 'meta', tickets_solved: 'crm', ticket_stars: 'crm', deals_won: 'crm', won_amount: 'crm', meetings_held: 'crm', tasks_done: 'crm', practice_passed: 'ai' };
const ALERTS: Record<string, string> = { chats: 'meta', phone: 'telephony|calls|dialer', ready: 'calls|dialer', away: 'calls|dialer', break: 'calls|dialer', wrapup: 'calls|dialer', call: 'calls|dialer' };
const GOES: Record<string, string> = { flow: 'flows', queue: 'queues', extension: 'extensions', group: 'ring_groups', room: 'conference_rooms', ai: 'phone_agents', fax: 'fax_lines' };

/** The form for one record, made from the schema. */
@Component({
  selector: 'sy-record', imports: [Drawer, FieldInput, Icon, Pick, FormsModule, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sy-drawer [title]="title() || (id() ? row()?.[head()] || def().one[0].toUpperCase() + def().one.slice(1) : 'Add ' + def().one)" [width]="res() === 'phone_keysets' || res() === 'desk_phones' ? 760 : width()" (close)="leave()">
      <form id="rec" class="stack" (ngSubmit)="save()">
        <ng-content />
        @if (made(); as m) {
          <p class="note">Copy this now. It is shown only once.</p>
          @for (k of keys(m); track k) { <div><span class="label">{{ k | words }}</span><div class="copy"><code>{{ m[k] }}</code><button type="button" class="btn small" (click)="ui.copy(m[k])">Copy</button></div></div> }
        } @else if (row()) {
          @for (f of fields(); track f.name) {
            @if (heads[res() + '.' + f.name]; as h) { <h3 class="sec">{{ h }}</h3> }
            @if (f.name === 'dest_id') {
              <div><label class="label" for="dest">Sends calls to</label><sy-pick [id]="'dest'" [ref]="destRef()" [value]="row()![f.name]" (valueChange)="set(f.name, $event)" /></div>
            } @else if (f.name === 'else_id') {
              <div><label class="label" for="dest">Go to</label><sy-pick [id]="'dest'" [ref]="destRef()" [value]="row()![f.name]" (valueChange)="set(f.name, $event)" /></div>
            } @else if (f.name === 'custom' && own().length) {
              @for (o of own(); track o.name) { <sy-field [field]="o" [res]="res()" [value]="row()!['custom']?.[key(o)] ?? null" [text]="row()!['custom_labels']?.[key(o)] ?? ''" (valueChange)="setOwn(o, $event)" [error]="bad()?.field === o.name ? bad()!.message : ''" [readonly]="!editable()" /> }
              @if (rest(); as r) { <sy-field [field]="f" [res]="res()" [value]="r" (valueChange)="setRest($event)" [readonly]="!editable()" /> }
            } @else if (f.name === 'custom' && res() !== 'contacts' && !filled(row()!['custom'])) {
            } @else {
              <sy-field [field]="f" [res]="res()" [value]="row()![f.name]" [text]="row()![f.name + '_label'] ?? ''" (valueChange)="set(f.name, $event)" [error]="bad()?.field === f.name ? bad()!.message : ''" [readonly]="!editable() || (!!f.once && !!id())" [set]="!!row()![f.name + '_set']" />
            }
          }
          @if (bad() && !fieldShown()) { <p class="note bad">{{ bad()!.message }}</p> }
          @if (facts().length) { <dl>@for (f of facts(); track f.name) { <dt>{{ f.label }}</dt><dd>{{ show(f) }}</dd> }</dl> }
        } @else { @for (n of [1,2,3,4]; track n) { <div class="skeleton" style="height:36px"></div> } }
      </form>
      <ng-container foot>
        @if (made()) { <button class="btn main" (click)="close.emit()">Done</button> } @else {
          @if (id() && editable() && !def().no_delete) { <button type="button" class="btn quiet danger" style="margin-right:auto" (click)="remove()"><sy-icon name="trash" [size]="16" />Delete</button> }
          <button type="button" class="btn" (click)="leave()">{{ editable() ? 'Cancel' : 'Close' }}</button>
          @if (editable()) { <button class="btn main" form="rec" [disabled]="busy() || !row()">{{ id() ? 'Save' : 'Add ' + def().one }}</button> }
        }
      </ng-container>
    </sy-drawer>`,
  styles: '.sec{font-size:14.5px;margin:10px 0 -4px;padding-top:16px;border-top:1px solid var(--line)}dl{display:grid;grid-template-columns:auto 1fr;gap:5px 16px;border-top:1px solid var(--line);padding-top:14px;font-size:13px}dt{color:var(--ink-3)}dd{overflow-wrap:anywhere}',
})
export class Record_ {
  private api = inject(Api); ui = inject(Ui); heads = HEADS;
  res = input.required<string>();
  id = input<number | null>(null);
  preset = input<Row>({});
  only = input<string[] | null>(null);
  hide = input<string[]>([]);
  title = input('');
  width = input(540);
  close = output<void>();
  saved = output<Row>();
  row = signal<Row | null>(null);
  touched = new Set<string>();
  bad = signal<ApiError | null>(null);
  busy = signal(false);
  made = signal<Row | null>(null);
  def = computed(() => this.api.def(this.res())!);
  editable = computed(() => this.api.editable(this.res()) && !(this.def().no_create && !this.id()));
  head = computed(() => this.def().fields.find((f) => ['name', 'title', 'subject', 'number'].includes(f.name))?.name ?? 'name');
  own = computed(() => this.api.own(this.res()));
  key = (f: Field) => f.name.slice(7); filled = (o: any) => !!Object.keys(o ?? {}).length;
  /** Values without a field of their own, for example from an import. */
  rest = computed(() => { const mine = this.own().map(this.key), l = Object.entries(this.row()?.['custom'] ?? {}).filter(([k]) => !mine.includes(k)); return l.length || this.res() === 'contacts' ? Object.fromEntries(l) : null; });
  setOwn(f: Field, v: any) { this.set('custom', { ...(this.row()!['custom'] ?? {}), [this.key(f)]: v }); if (this.bad()?.field === f.name) this.bad.set(null); }
  setRest(v: Row) { const mine = this.own().map(this.key), c = this.row()!['custom'] ?? {}; this.set('custom', { ...Object.fromEntries(Object.entries(c).filter(([k]) => mine.includes(k))), ...v }); }
  private lost = signal<number[] | null>(null); // the stages that mean lost
  fields = computed(() => {
    const r = this.row() ?? {}, lost = this.lost();
    return this.def().fields.filter((f) => !f.read && !(this.res() === 'deals' && f.name.startsWith('lost_') && !lost?.includes(r['stage_id'])) && !this.hide().includes(f.name) && !(f.name === 'position' && this.res() === 'deals') && (!this.only() || this.only()!.includes(f.name)) && (!f.if || (([k, v]) => v.split('|').includes(String(r[k])))(f.if.split('=')))).map((f) => (f.helps ? { ...f, help: f.helps[r[f.by!]] ?? f.help } : f));
  });
  facts = computed(() => (this.id() && !this.only() ? this.def().fields.filter((f) => f.read && this.row()?.[f.name] != null && this.row()?.[f.name] !== '' && f.kind !== 'json') : []));
  fieldShown = computed(() => [...this.fields(), ...this.own()].some((f) => f.name === this.bad()?.field && f.name !== 'dest_id'));
  destRef = computed(() => ({ flow: 'flows', queue: 'queues', extension: 'extensions', group: 'ring_groups', room: 'conference_rooms', ai: 'phone_agents', fax: 'fax_lines' } as Row)[this.row()?.['dest_type'] || this.row()?.['else_type']] ?? 'flows');
  keys = Object.keys;
  constructor() {
    effect(async () => {
      const id = this.id(), res = this.res();
      if (res === 'deals' && !untracked(this.lost)) this.api.get('/r/stages?f.kind=lost&size=500').then((s) => this.lost.set(s.rows.map((x: Row) => x['id'])), () => 0);
      if (!id) { untracked(() => { const r: Row = {}; for (const f of this.def().fields) if (f.default !== undefined) r[f.name] = structuredClone(f.default); else if (f.kind === 'enum' && f.req) r[f.name] = f.enum![0]; const cur = this.api.me()?.['company']?.settings?.currency; if (cur && this.def().fields.some((f) => f.name === 'currency' && f.own !== 'sum')) r['currency'] = cur; this.row.set({ ...r, ...this.preset() }); });
        if (this.def().fields.some((f) => f.name === 'stage_id') && !this.preset()['stage_id']) this.api.get('/r/stages?f.kind=open&size=1' + (this.preset()['pipeline_id'] ? '&f.pipeline_id=' + this.preset()['pipeline_id'] : '')).then((s) => { const x = s.rows[0]; if (x && !this.row()?.['stage_id']) this.row.update((r) => ({ ...r, stage_id: x.id, stage_id_label: x.name })); }).catch(() => 0);
        return; }
      try { this.row.set(await this.api.get(`/r/${res}/${id}`)); } catch (e) { this.ui.err(e); this.close.emit(); }
    });
  }
  set(k: string, v: any) {
    const was = this.row(); if (this.res() === 'meetings' && k === 'starts_at' && v && was?.['starts_at'] && was['ends_at']) { this.touched.add('ends_at'); this.row.update((r) => ({ ...r, ends_at: new Date(Date.parse(v) + Date.parse(was['ends_at']) - Date.parse(was['starts_at'])).toISOString() })); } // the length stays
    this.touched.add(k); this.row.update((r) => ({ ...r, [k]: v, ...(k === 'dest_type' ? { dest_id: null } : k === 'else_type' ? { else_id: null } : {}) })); if (k === 'dest_type') this.touched.add('dest_id'); if (k === 'else_type') this.touched.add('else_id'); if (this.bad()?.field === k) this.bad.set(null); }
  show(f: Field) { const v = this.row()![f.name]; return f.kind === 'ts' ? when(v) : f.kind === 'ref' ? this.row()![f.name + '_label'] : f.kind === 'num' ? money(v) : Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v); }
  async leave() { if (this.touched.size && this.editable() && !this.made() && !(await this.ui.confirm('Discard your changes?', 'What you typed is not saved yet.', 'Discard'))) return; this.close.emit(); }
  async save() {
    if (this.busy() || !this.editable()) return;
    const r = this.row()!, b: Row = {};
    for (const f of this.def().fields) if (!f.read && (this.id() ? this.touched.has(f.name) && !f.once : r[f.name] !== undefined)) b[f.name] = r[f.name];
    this.busy.set(true); this.bad.set(null);
    try {
      const out = this.id() ? await this.api.patch(`/r/${this.res()}/${this.id()}`, b) : await this.api.post(`/r/${this.res()}`, b);
      this.touched.clear();
      this.saved.emit({ ...r, ...out, id: out?.id ?? this.id() });
      const once = out?.once ?? {};
      if (once['invited']) { this.ui.say(`${once['invited']} gets an email with a link to choose a password.`); this.close.emit(); } else if (Object.keys(once).length) this.made.set(once); else { this.ui.say('Saved.'); this.close.emit(); }
    } catch (e) { if (e instanceof ApiError) this.bad.set(e); else this.ui.err(e); }
    this.busy.set(false);
  }
  async remove() {
    if (!(await this.ui.confirm(`Delete this ${this.def().one}?`, this.api.goes(this.res()), 'Delete'))) return;
    if ((await this.ui.run(this.api.del(`/r/${this.res()}/${this.id()}`).then(() => true), 'Deleted.'))) { this.saved.emit({ id: this.id(), deleted: true }); this.close.emit(); }
  }
}
