import { inject } from '@angular/core';
import { CanActivateFn, Route, Router, Routes } from '@angular/router';
import { Api } from './core/api';
import { Login, home } from './pages/login';
import { Shell } from './shell';

const signedIn: CanActivateFn = () => { const a = inject(Api), m = a.me(); return m && !m['must_change_password'] ? true : inject(Router).parseUrl('/login'); };
/** Menu items a role cannot see cannot be opened by address either. The server checks every request as well. */
const page = (key: string): CanActivateFn => () => { const a = inject(Api); return (a.me()?.['menu'] ?? []).some((m: any) => m.key === key) || inject(Router).parseUrl(home(a)); };
const superOnly: CanActivateFn = () => { const a = inject(Api); return (a.me()?.['super'] && !a.company()) || inject(Router).parseUrl(home(a)); };
const clientOnly: CanActivateFn = () => { const a = inject(Api); return !!a.me()?.['client'] || inject(Router).parseUrl(home(a)); };

/** One sidebar entry, one page. data reaches the page as its inputs. */
const p = (path: string, key: string, title: string, loadComponent: Route['loadComponent'], data?: object): Route => ({ path, canActivate: [page(key)], loadComponent, title, data });
const list = (path: string, key: string, title: string, res: string, about: string, more: object = {}) => p(path, key, title, () => import('./pages/list').then((m) => m.List), { res, heading: title, about, ...more });
const report = (kind: string, title: string, key = 'r-' + kind) => p('reports/' + kind, key, title, () => import('./pages/reports').then((m) => m.Reports), { kind });
const phone = (path: string, tab: string, title: string) => p(path, tab, title, () => import('./pages/telephony').then((m) => m.Telephony), { tab });
const connect = (path: string, key: string, tab: string, title: string) => p(path, key, title, () => import('./pages/integrations').then((m) => m.Integrations), { tab });
const portal = (path: string, view: string, title: string): Route => ({ path, canActivate: [clientOnly], loadComponent: () => import('./pages/portal').then((m) => m.Portal), title, data: { view } });

export const routes: Routes = [
  { path: 'login', component: Login, title: 'Sign in' },
  { path: 'set-password', loadComponent: () => import('./pages/setpassword').then((m) => m.SetPassword), title: 'Choose a password' },
  { path: 'wallboard', canActivate: [signedIn, page('floor')], loadComponent: () => import('./pages/wallboard').then((m) => m.Wallboard), title: 'Wallboard' },
  { path: '', component: Shell, canActivate: [signedIn], children: [
    { path: '', pathMatch: 'full', canActivate: [() => { const a = inject(Api); return inject(Router).parseUrl(home(a)); }], children: [] },
    // Work
    p('home', 'home', 'Overview', () => import('./pages/home').then((m) => m.Home)), p('desk', 'desk', 'Agent desk', () => import('./pages/desk').then((m) => m.DeskPage)), p('tasks', 'tasks', 'Tasks', () => import('./pages/tasks').then((m) => m.Tasks)), p('calendar', 'calendar', 'Calendar', () => import('./pages/calendar').then((m) => m.Calendar)),
    // Call centre
    p('floor', 'floor', 'Live floor', () => import('./pages/floor').then((m) => m.Floor)), p('switchboard', 'switchboard', 'Switchboard', () => import('./pages/switchboard').then((m) => m.Switchboard)), p('conference-rooms', 'rooms', 'Conference rooms', () => import('./pages/rooms').then((m) => m.Rooms)), p('queue-control', 'control', 'Queue control', () => import('./pages/control').then((m) => m.Control)), p('queue-agents', 'queue_agents', 'Queue agents', () => import('./pages/queueagents').then((m) => m.QueueAgents)), p('queues', 'queues', 'Queues', () => import('./pages/queues').then((m) => m.Queues)), p('ring-groups', 'ring_groups', 'Ring groups', () => import('./pages/groups').then((m) => m.Groups)),
    list('callbacks', 'callbacks', 'Callbacks', 'callbacks', 'Who should be called back, when, and by whom. A callback is done as soon as someone has spoken with the person.', { dial: 'phone' }),
    p('missed', 'missed', 'Missed calls', () => import('./pages/missed').then((m) => m.Missed)), p('voicemail', 'voicemail', 'Voicemail', () => import('./pages/voicemail').then((m) => m.Voicemail)), p('calls', 'calls', 'Call history', () => import('./pages/calls').then((m) => m.Calls)),
    list('phone-book', 'phonebook', 'Phone book', 'phonebook', 'Numbers that everybody needs. They show up in the dialer and when a call is transferred.', { dial: 'phone' }),
    list('blocked', 'blocked', 'Blocked callers', 'blocked_numbers', 'These callers never reach your team.'), list('outcomes', 'outcomes', 'Call outcomes', 'dispositions', 'What agents choose at the end of a call.', { start: 'position' }),
    list('quality', 'reviews', 'Quality scores', 'qa_reviews', 'Reviewed calls. Open a call in the call history to score it.'), list('scorecards', 'scorecards', 'Scorecards', 'qa_forms', 'The questions that reviewers answer about a call.'),
    report('calls', 'Call report'), report('queues', 'Queue report'), report('agents', 'Agent report'),
    // Auto dialer
    p('campaigns', 'campaigns', 'Campaigns', () => import('./pages/campaigns').then((m) => m.Campaigns)), list('do-not-call', 'dnc', 'Do not call', 'dnc', 'The dialer never calls these numbers.'), report('dialer', 'Dialer report'),
    // Order confirmation
    p('orders', 'orders', 'Orders', () => import('./pages/orders').then((m) => m.Orders)), p('customers', 'clients', 'Customers', () => import('./pages/clients').then((m) => m.Clients)), p('customers/:id', 'clients', 'Customer', () => import('./pages/clients').then((m) => m.Client)),
    list('call-scripts', 'scripts', 'Call scripts', 'robocall_templates', 'What the system says, which key does what, and how often it tries again.'), connect('shops', 'stores', 'stores', 'Online shops'), report('orders', 'Order report'), report('customers', 'Customer report', 'r-clients'),
    // Sales
    p('contacts', 'contacts', 'Contacts', () => import('./pages/contacts').then((m) => m.Contacts)), p('contacts/:id', 'contacts', 'Contact', () => import('./pages/contact').then((m) => m.Contact)), p('deals', 'deals', 'Deals', () => import('./pages/deals').then((m) => m.Deals)),
    list('quotes', 'quotes', 'Quotes', 'quotes', 'Offers you sent, and what became of them.'), list('products', 'products', 'Products', 'products', 'What you sell, for quotes.'),
    p('companies', 'orgs', 'Companies', () => import('./pages/companies').then((m) => m.Companies)), p('companies/:id', 'orgs', 'Company', () => import('./pages/companies').then((m) => m.Company)), p('pipelines', 'stages', 'Pipelines', () => import('./pages/pipelines').then((m) => m.Pipelines)),
    p('lead-rules', 'lead-rules', 'Lead rules', () => import('./pages/leads').then((m) => m.LeadRules)), p('booking-pages', 'booking', 'Booking pages', () => import('./pages/leads').then((m) => m.BookingPages)), list('email-texts', 'email-texts', 'Email texts', 'email_texts', 'Texts that your team can choose when they write an email to a contact.'), report('leads', 'Lead report'), report('meetings', 'Meeting report'),
    list('lost-reasons', 'lost-reasons', 'Lost reasons', 'lost_reasons', 'What people choose when a deal is lost. The sales report counts them.', { start: 'position' }), list('own-fields', 'own-fields', 'Own fields', 'custom_fields', 'What your company needs to know about contacts, companies, deals and tickets. The fields appear in every form, list, filter and import.', { reload: true }), list('targets', 'targets', 'Targets', 'targets', 'Goals that show up on the overview.'), report('sales', 'Sales report'),
    // Support
    p('tickets', 'tickets', 'Tickets', () => import('./pages/tickets').then((m) => m.Tickets)), p('tickets/:id', 'tickets', 'Ticket', () => import('./pages/ticket').then((m) => m.Ticket)), p('ticket-teams', 'ticket-teams', 'Teams', () => import('./pages/support').then((m) => m.TicketTeams)), list('ticket-categories', 'ticket-kinds', 'Categories', 'ticket_kinds', 'What tickets are about. A category chooses the team, and the report shows where problems come from.', { start: 'position' }),
    p('answer-times', 'ticket-targets', 'Answer times', () => import('./pages/support').then((m) => m.AnswerTimes)), p('ticket-rules', 'ticket-rules', 'Ticket rules', () => import('./pages/support').then((m) => m.TicketRules)), p('support-mailboxes', 'ticket-boxes', 'Support mailboxes', () => import('./pages/support').then((m) => m.TicketBoxes)), p('support-page', 'ticket-page', 'Support page', () => import('./pages/support').then((m) => m.TicketPage)), p('ticket-settings', 'ticket-setup', 'Ticket settings', () => import('./pages/support').then((m) => m.TicketSetup)), report('tickets', 'Ticket report'),
    // Messages and ads
    p('inbox', 'inbox', 'Inbox', () => import('./pages/inbox').then((m) => m.Inbox)), p('broadcasts', 'broadcasts', 'Broadcasts', () => import('./pages/growth').then((m) => m.Casts)), p('message-series', 'sequences', 'Message series', () => import('./pages/growth').then((m) => m.Sequences)), p('customer-groups', 'segments', 'Customer groups', () => import('./pages/growth').then((m) => m.Segments)), report('marketing', 'Marketing report'), p('templates', 'templates', 'WhatsApp templates', () => import('./pages/templates').then((m) => m.Templates)),
    p('whatsapp-numbers', 'wa-numbers', 'WhatsApp numbers', () => import('./pages/whatsapp').then((m) => m.WaNumbers)), p('chat-links', 'chat-links', 'Chat links', () => import('./pages/whatsapp').then((m) => m.ChatLinks)), p('opt-outs', 'opt-outs', 'Opt-outs', () => import('./pages/whatsapp').then((m) => m.OptOuts)),
    p('whatsapp-calls', 'wa-calls', 'Call numbers', () => import('./pages/wacalls').then((m) => m.WaCalls)), p('call-permissions', 'call-permissions', 'Call permissions', () => import('./pages/wacalls').then((m) => m.WaPermits)), report('whatsapp-calls', 'WhatsApp call report', 'r-wa-calls'),
    p('customer-forms', 'chat-forms', 'Customer forms', () => import('./pages/chatforms').then((m) => m.ChatForms)), p('form-answers', 'form-answers', 'Form answers', () => import('./pages/chatforms').then((m) => m.FormAnswers)),
    p('chat-products', 'chat-products', 'Meta catalogue', () => import('./pages/chatshop').then((m) => m.ChatProducts)),  p('posts', 'posts', 'Post calendar', () => import('./pages/social').then((m) => m.PostCalendar)), p('published-posts', 'post-list', 'Published posts', () => import('./pages/social').then((m) => m.PostList)), p('comments', 'comments', 'Comments', () => import('./pages/social').then((m) => m.Comments)), report('posts', 'Posts report'),
    p('ads', 'ads', 'Ad campaigns', () => import('./pages/ads').then((m) => m.Ads)), p('ads/new', 'ads', 'New ad', () => import('./pages/adbuild').then((m) => m.AdBuild)), ...[['ad-leads', 'Leads from ads', 'AdLeads'], ['lead-forms', 'Lead forms', 'LeadForms'], ['audiences', 'Audiences', 'Audiences'], ['ad-rules', 'Ad rules', 'AdRules'], ['ad-results', 'Results for Meta', 'AdResults']].map(([path, title, c]) => p(path, path, title, () => import('./pages/adtools').then((m: any) => m[c]))), report('ads', 'Ads report'), connect('accounts', 'accounts', 'meta', 'Connected accounts'),
    p('automatic-answers', 'rules', 'Automatic answers', () => import('./pages/chatrules').then((m) => m.ChatRules)), p('chat-setup', 'chat-setup', 'Chat setup', () => import('./pages/chatrules').then((m) => m.ChatSetup)),
    list('saved-replies', 'saved', 'Saved replies', 'saved_replies', 'Texts for the whole team. In the inbox, type / to find one.'), list('labels', 'labels', 'Labels', 'chat_labels', 'Sort conversations, and filter the inbox by them.'),
    report('messages', 'Message report'), report('whatsapp', 'WhatsApp report'),
    ...[['chat-services', 'chat-services', 'Chat services', 'ChatServices'], ['chat-shops', 'chat-shops', 'Shops', 'ChatShops'], ['shop-products', 'shop-items', 'Shop products', 'ShopItems'], ['chat-orders', 'chat-orders', 'Orders', 'ChatOrders'], ['unfinished', 'chat-drafts', 'Unfinished', 'ChatDrafts']].map(([a, b, c, d]) => p(a, b, c, () => import('./pages/chatsales').then((m) => (m as any)[d]))), p('chat-requests', 'chat-requests', 'Bookings and requests', () => import('./pages/chatsales').then((m) => m.ChatOrders), { requests: true }), report('chat-sales', 'Chat sales report'),
    ...[['payments', 'payments', 'Payments', 'Payments'], ['ways-to-pay', 'pay-methods', 'Ways to pay', 'PayMethods']].map(([a, b, c, d]) => p(a, b, c, () => import('./pages/payments').then((m) => (m as any)[d]))), report('payments', 'Payment report'),
    ...[['parcels', 'parcels', 'Parcels', 'Parcels'], ['couriers', 'couriers', 'Couriers', 'Couriers'], ['parcel-messages', 'parcel-texts', 'Parcel messages', 'ParcelTexts']].map(([a, b, c, d]) => p(a, b, c, () => import('./pages/parcels').then((m) => (m as any)[d]))), report('parcels', 'Parcel report'),
    // AI assistant
    p('ai/setup', 'ai-setup', 'Start here', () => import('./pages/aisetup').then((m) => m.AiSetup)), p('ai/routing', 'ai-routes', 'Who answers what', () => import('./pages/aisetup').then((m) => m.AiRoutes)),
    p('ai/agents', 'ai-agents', 'AI agents', () => import('./pages/ai').then((m) => m.AiAgents)), p('ai/test', 'ai-try', 'Test chat', () => import('./pages/ai').then((m) => m.AiTest)), p('ai/knowledge', 'ai-knowledge', 'Knowledge base', () => import('./pages/ai').then((m) => m.AiKnowledge)), p('ai/questions', 'ai-questions', 'Open questions', () => import('./pages/ai').then((m) => m.AiQuestions)),
    p('ai/phone-agents', 'phone-agents', 'Phone agents', () => import('./pages/aiphone').then((m) => m.PhoneAgents)), p('ai/calls-live', 'ai-calls-live', 'Live AI calls', () => import('./pages/aiphone').then((m) => m.AiCallsLive)), p('ai/calls', 'ai-calls', 'AI calls', () => import('./pages/aiphone').then((m) => m.AiCalls)), report('ai-calls', 'AI call report'),
    p('ai/voice', 'ai-voice', 'Voice', () => import('./pages/aivoice').then((m) => m.AiVoice)), p('ai/accounts', 'ai-own', 'Own AI accounts', () => import('./pages/aiplatform').then((m) => m.AiOwn)),
    list('ai/actions', 'ai-actions', 'AI actions', 'ai_actions', 'Let the AI ask your own systems, for example where a parcel is. It decides by the description when to use an action.'), report('ai', 'AI report'),
    // Phone system
    p('flows', 'flows', 'Call flows', () => import('./pages/flows').then((m) => m.Flows)), p('flows/:id', 'flows', 'Call flow', () => import('./pages/builder').then((m) => m.Builder)), phone('numbers', 'numbers', 'Numbers'), phone('extensions', 'extensions', 'Extensions'), phone('trunks', 'trunks', 'Trunks'),
    list('outbound-routes', 'routes', 'Outbound routes', 'outbound_routes', 'Which trunk an outgoing call uses, by the first digits of the number.', { start: 'priority' }), list('opening-hours', 'hours', 'Opening hours', 'schedules', 'When you are open. Call flows use them.'), phone('audio', 'audio', 'Audio'), p('phone-health', 'health', 'Phone health', () => import('./pages/health').then((m) => m.Health)), report('lines', 'Line report'),
    // Team
    p('people', 'people', 'People', () => import('./pages/people').then((m) => m.People)), p('roles', 'roles', 'Roles', () => import('./pages/roles').then((m) => m.Roles)), list('shifts', 'shifts', 'Shifts', 'shifts', 'Who works when.', { start: '-starts_at' }),
    list('breaks', 'breaks', 'Breaks', 'break_reasons', 'Reasons for a break, and how long it may last.'), report('attendance', 'Attendance report'),
    // Integrations
    connect('automations', 'automations', 'auto', 'Automations'), connect('website-forms', 'forms', 'forms', 'Website forms'), connect('dialer-sdk', 'sdk', 'sdk', 'Dialer for your site'), p('connect', 'connect', 'Connect other tools', () => import('./pages/open').then((m) => m.Connect)), p('live-data', 'feeds', 'Live data', () => import('./pages/open').then((m) => m.LiveData)), p('api-guide', 'api-guide', 'API guide', () => import('./pages/open').then((m) => m.ApiGuide)),
    connect('api-keys', 'keys', 'keys', 'API keys'), connect('webhooks', 'webhooks', 'hooks', 'Webhooks'),
    // Company
    p('mail-server', 'mail', 'Mail server', () => import('./pages/mail').then((m) => m.MailServers)), p('sent-emails', 'emails', 'Sent emails', () => import('./pages/mail').then((m) => m.SentEmails)),
    p('settings', 'settings', 'Company settings', () => import('./pages/settings').then((m) => m.Settings)), p('billing', 'billing', 'Balance and usage', () => import('./pages/billing').then((m) => m.Billing)), list('audit', 'audit', 'Audit log', 'audit_logs', 'Who changed what, and when. Nobody can edit this list.', { start: '-created_at' }),
    { path: 'account', loadComponent: () => import('./pages/account').then((m) => m.Account), title: 'Account' },
    portal('portal', 'orders', 'Orders'), portal('portal/connect', 'connect', 'Connect'), portal('portal/balance', 'balance', 'Balance'),
    { path: 'platform', canActivate: [superOnly], loadChildren: () => import('./pages/platform').then((m) => m.PLATFORM_ROUTES) },
  ] },
  { path: '**', redirectTo: '' },
];
