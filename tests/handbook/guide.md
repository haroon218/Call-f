# How to read this book
This handbook shows the whole platform as it runs today. All pictures come from the running system with the demo company “Northwind Living”, a furniture shop.
- To understand the product, read the next four chapters: **What the platform is**, **From zero to the first call**, **The roles** and **The processes**. They fill the first fifty pages.
- To look something up, use **Every page**. It has one entry for each page of the menu: what it is for, who sees it, how to use it, and every field of its form.
- The last chapters say what was tested, what could not be tested here, and how the platform compares with the best known products.
Names in blue are links. In a PDF reader you can also open the bookmarks at the side, or search for the name of a page.
# What the platform is
One system for everything between a company and its customers: phone calls, chats, orders, sales, support and marketing. You run the platform and sell it to companies. Each company sees only its own data, and pays for the modules that it uses.
## Three levels
| Level | Who | What they do |
|---|---|---|
| The platform | You, the super admin | Creates companies, sells plans, connects phone carriers and AI services, sets prices, sends invoices, watches the health of the phone network. |
| A company | Administrator, supervisors, agents, or any role that the company makes itself | Works with customers. Decides about its own people, rules, texts and connections. |
| A client of a company | A shop for which a company confirms orders | Has a small portal of its own: its orders, its balance and its connection. |
## The modules
A module is a part that you switch on or off for a company. A company with one module sees only the pages of that module; nothing is empty or locked. When a module is switched off, its pages, its part of the customer history and its interface for programs close. The data stays, and is there again when the module is switched on.
| Module | In short |
|---|---|
| CRM | Contacts, companies, deals, quotes, invoices, tickets, tasks, calendar |
| Call centre | Queues, live floor, softphone in the browser, recordings. Brings phone lines and call flows with it |
| Phone system | Extensions, desk phones, ring groups, voicemail, conference rooms, paging |
| Call flows | The menu that callers hear, drawn with boxes and lines |
| Auto dialer | Campaigns that call lists of people, for agents or with a recorded text |
| Order confirmation | A robot calls the buyer of an online order and asks for a yes. Payments and parcels |
| Meta channels | WhatsApp, Messenger, Instagram, posts, comments and ads |
| Website chat | A chat window for the website of the company |
| Email, SMS and robo calls | Marketing: campaigns, landing pages, pop-ups, coupons, surveys, events, points, blog |
| AI | Answers in chats and on the phone, from the knowledge and the shop of the company |
| Call history and quality | Call history, recordings, scorecards and reports |
## What is shared
Customers, agents, phones and phone lines exist once and are used by all modules. That is why a robo call, a chat, a parcel and a quote of the same person stand in one history, and why an agent has one phone and one state for all queues and campaigns.
## The menu
The narrow column on the left has one icon for each area. The column beside it has the pages of that area. A yellow number means that something waits there. **Ctrl K** opens the search from everywhere: it finds customers, orders, tickets, invoices and pages, and calls a number.
!modules
# From zero to the first call
This is the way of a new customer of yours, from an empty platform to working agents. Steps 1 and 2 you do once for the whole platform.
## 1. Prepare the platform
1. Open [Carriers](/platform/trunks) and add your phone provider: its address, and the user name or the IP address with which you sign in. The state turns to “Reachable” when Asterisk gets an answer from it.
2. Open [Numbers](/platform/numbers) and add the phone numbers of this provider. A number can be given to a company now or later.
3. Open [Prefixes](/platform/prefixes) to decide which carrier takes which destination, or to close expensive countries.
4. Open [Price lists](/platform/prices): what the provider charges you, and what you charge companies.
5. Open [Plans](/platform/plans): what a company pays each month, and which modules and limits it gets.
6. If companies should use AI, add a service under [AI services](/platform/ai-services) and choose the model under [AI settings](/platform/ai).
7. Add your [Mail server](/platform/mail-server). Invitations and new passwords go out over it.
> Everything about the phone network is kept in the database and changed in the panel. Asterisk reads it live. Nobody edits a configuration file.
## 2. Decide how companies come to you
Create them yourself, or switch on [Sign-up settings](/platform/sign-up-settings): then a company opens its own account with free days to try. Your own name and logo are under [Brand](/platform/brand).
## 3. Create a company
!story company home add list password
## 4. The company sets itself up
The administrator sees [Getting started](/getting-started). It lists only what the modules of this company need, in the right order. A step ticks itself off when it is really done, not when somebody clicked on it.
!story company start
1. [Company settings](/settings): name, time zone, country and currency. Opening hours, phone numbers and prices follow them.
2. [Roles](/roles) and [People](/people): who works here, and what each role may see. Every person gets an invitation by email.
3. [Extensions](/extensions): each agent gets a phone. The phone in the browser needs nothing else; a desk phone is prepared under [Desk phones](/desk-phones).
4. [Queues](/queues) and [Queue agents](/queue-agents): where callers wait, and who answers.
5. [Opening hours](/opening-hours), then a [Call flow](/flows) from a ready example.
6. [Numbers](/numbers): point the phone number at the flow, a queue, a person or an AI agent.
7. Call the number. The call appears on the [Live floor](/floor).
!story flows flow
# The roles
A role is a list of permissions. Three roles are there from the start. A company can change them and make any other role, for example “Sales only”, “Marketing” or “Accounting”, under [Roles](/roles). Under [Sidebar of roles](/role-sidebars) it also decides which pages a role finds in its menu, and in which order.
> The menu only hides pages. The permission is checked again by the server for every single request, so nobody reaches a page by typing its address.
| Role | Works with | Cannot |
|---|---|---|
| Super admin | All companies, money, carriers, AI services, health | Read chats or customers of a company, unless they sign in as its administrator. That is written into the audit log of the company. |
| Administrator | Everything in the own company | See other companies |
| Supervisor | Live floor, queues, team, campaigns, reports, quality | Change settings, roles, prices, or connections |
| Agent | Own desk, customers, chats, tickets, own hours and scores | See work of others that is not shared, reports, or settings |
| Client shop | Own orders and balance in the portal | See anything of the company or of other shops |
## The day of the super admin
1. Open [Overview](/platform): companies, calls and warnings of today.
2. Look at [Phone health](/platform/health). It checks carriers, phones, audio, disk, certificates and the database once a minute, says what is wrong and what to do.
3. Look at [Balances](/platform/balances): whoever is at zero cannot make outgoing calls, and orders wait. Add money when it has arrived.
4. Look at [Invoices](/platform/invoices) and [Payments received](/platform/payments-received). Plan invoices are written and sent by themselves.
5. Once a month: [Profit](/platform/profit) and [Revenue report](/platform/revenue).
!page /platform/health The health page: each check says what it looked at, and what to do when it is not good.
## The day of the administrator
1. [Overview](/home) and [Alerts](/alerts): what is not as it should be.
2. [Alert rules](/alert-rules) decide what counts as a problem: too many callers waiting, a phone line that is down, a balance that runs out.
3. New people: [People](/people), then their queues under [Queue agents](/queue-agents).
4. Changes of numbers, texts and rules in the pages of each module.
5. [Audit log](/audit): who changed what. [Recycle bin](/recycle-bin): bring something back that was deleted.
!page /home The first page of an administrator.
## The day of the supervisor
1. Keep the [Live floor](/floor) open, or the wallboard on a big screen.
2. When callers wait too long: open [Queue control](/queue-control), change the order, or put more agents into the queue.
3. Help an agent: Listen, Whisper or Join on the live floor.
4. [Missed calls](/missed) and [Callbacks](/callbacks): nobody should be forgotten.
5. [Quality scores](/quality): listen to calls and score them. The AI scores the rest by the same card.
6. [Week plan](/shifts), [Leave and swaps](/leave), [Who is here](/who-is-here) and [Time sheets](/time-sheets).
7. Reports: [Queue report](/reports/queues) and [Agent report](/reports/agents).
!story queue control floor
## The day of the agent
1. Sign in, press **Clock in**, and press **Take calls** on the [Agent desk](/desk).
2. A call rings. The customer and their history are already on the page.
3. During the call: hold, transfer, park, notes, the script of the queue.
4. After the call: an outcome and a note. Then the next call comes.
5. Between calls: the [Inbox](/inbox), own [Tickets](/tickets), [Tasks](/tasks) and [Callbacks](/callbacks).
6. A break is one click in the state at the top. The supervisor sees it, and it counts in the report.
!story inbound ready
## On a phone
The panel fits on a phone. Agents who are on the road work with chats, contacts, tasks and their hours.
!story phone
## Which role sees which page
The three roles as they are at the start. A dot means that the page is in the menu of this role.
!roles
# The processes
This chapter follows the work through the modules. A blue box says what the system does by itself.
## A customer calls
Modules: call centre, phone lines, call flows, CRM, quality.
1. The call arrives from the carrier. The number belongs to a company and points to a [Call flow](/flows).
2. The flow greets the caller, looks at the [Opening hours](/opening-hours), and offers a menu. It can also ask for an order number, take a message or hand over to an AI agent.
3. The caller waits in a [Queue](/queues), hears the position and the music, and may ask for a callback instead of waiting.
4. The queue rings the right agent: whoever waited longest, in turns, or by level of skill.
!story inbound ring talk floor listen transfer consult wrap call contact
> The recording is kept and written down. The AI sums it up, finds the topic and the mood, and scores it by your scorecard. An event goes to your other systems. The time counts in the reports, and the cost is taken from the balance.
## Many callers wait
Modules: call centre.
!story queue control board floor
> When more callers wait than the limit of the queue allows, the supervisor gets a warning. When the wait is too long, the caller goes on to the next step of the queue: another queue, a voicemail, or a callback.
## A missed call is called back
Modules: call centre, CRM, tickets.
1. Somebody hangs up while waiting. They appear under [Missed calls](/missed).
2. Press **Call back**. When the person was reached, the row is finished by itself, for everybody in the team.
3. If the call needs more work, press **Ticket** at the call. The ticket keeps the call, the recording and the written text.
!story queue missed
> Before a call to a number on the [Do not call](/do-not-call) list, the panel warns the agent and asks. Campaigns and robo calls leave these people out completely.
## An online order is confirmed by phone
Modules: order confirmation, phone lines, payments, parcels, messages, marketing.
1. The shop sends the order: Shopify, WooCommerce, Magento, Daraz, or any system over the [API](/api-guide).
2. [Risk signs](/risk-signs) judge it: refused parcels before, an incomplete address, a high amount. An [Order path](/order-paths) decides: call now, ask for a code, let a person decide.
3. A robot calls the buyer with your [Call script](/call-scripts): press 1 to confirm, 2 to cancel, 3 to speak with somebody.
4. The answer goes back to the shop. Whoever pressed 3 waits in your queue.
5. A [Parcel](/parcels) is added by hand, from a file, or by the courier. It finds its order by the order number.
!story order
> Each step can tell the customer: confirmed, on its way, will come today, delivered. After the delivery the survey goes out, points are added, and the marketing campaign gets its share of the sale. If the balance of the company is empty, no call is made; the orders wait and go on by themselves after the top-up.
## A campaign calls many people
Modules: auto dialer, call centre, CRM.
1. Add a [Campaign](/campaigns): **preview** (the agent looks first), **progressive** (one call for each free agent), **predictive** (more calls than agents, within the allowed limit), or **broadcast** (a recorded text with keys).
2. Add people: a file, a customer group, or a [Lead list](/lead-lists). Double, wrong and blocked numbers are left out, and the panel says how many and why.
3. Set the hours and days. Nobody is called outside the hours of their own time zone.
4. Press **Start**. Agents get calls as from a queue. Busy numbers are tried again by your [Calling rules](/calling-rules).
!story dialer
## A customer writes a message
Modules: Meta channels or website chat, AI, orders, tickets.
1. The message arrives in the [Inbox](/inbox), whatever the channel. The first answer comes from an [Automatic answer](/automatic-answers), from the AI, or from a person.
2. The AI reads your [Knowledge base](/ai/knowledge) and the live products and prices of your shop. [Who answers what](/ai/routing) sends each number, ad or topic to the right AI agent or team.
3. For an order, the AI asks what it needs (this is a form that you design), sums it up, and asks for a yes. Then the order goes into your shop.
4. If the AI does not know the answer, or the customer asks for a person, a colleague takes over in the same chat. The unanswered question waits under [Open questions](/ai/questions) until you teach it.
!story chat inbox order ticket
> Orders from chats can be confirmed by a call, paid with a link, and tracked, all in the same chat. When a customer writes STOP, no campaign reaches them again.
## The AI answers the phone
Modules: AI, call centre.
1. Make a [Phone agent](/ai/phone-agents): its voice, language, first sentence, and what it may do, such as take a booking, look up an order, or pass the call on.
2. Point a number or a step of a call flow at it. Choose “always” or “only when nobody is free”.
3. Listen to it on the test number before you publish it.
4. [AI calls](/ai/calls) has every call with its text and result. With [Live calls](/ai/calls-live) a person reads along and can take over.
!page /ai/calls Calls that the AI took, and how each one ended.
## From a stranger to a paid invoice
Modules: marketing, CRM, payments.
1. A person fills in a [Website form](/website-forms), books a meeting on a [Booking page](/booking-pages), or answers an ad. The contact is made with its source.
2. [Lead rules](/lead-rules) give it to the right salesperson, who gets a task.
3. The [Deal](/deals) moves over the board. Deals that stand still are marked.
4. A [Quote](/quotes) is sent by email, SMS or WhatsApp. The customer chooses, signs and accepts on their own page.
5. The accepted quote wins the deal and becomes an [Invoice](/customer-invoices) with one click. The customer pays with a link.
!story sales
> The quote says when it was opened. Reminders for late invoices go out by themselves. The [Sales report](/reports/sales) and [What marketing brings](/reports/credit) show which campaign the money came from.
## A problem becomes a ticket and is solved
Modules: tickets, email, chat, calls, AI.
1. A ticket is opened by an email to your [Support mailbox](/support-mailboxes), on your [Support page](/support-page), from a chat, from a call, or by hand.
2. [Categories](/ticket-categories) and [Ticket rules](/ticket-rules) choose the team and the priority. [Answer times](/answer-times) count only your working hours, and warn before they are missed.
3. Answer in the ticket; the customer gets it as an email or in the chat. The AI can write the draft. Notes stay inside the team.
4. Write the time down, or let the clock run. It can go straight onto an invoice.
5. Press **Solved**. The customer is asked for a rating.
!story support
## A marketing campaign
Modules: marketing, CRM, website, shop.
1. Make a [Customer group](/customer-groups), for example “bought a sofa, not seen for 90 days”. It is always up to date.
2. Design an [Email](/email-designs), or choose SMS, WhatsApp, a robo call or a notification.
3. Try two versions, choose the best hour for each person, and leave out a comparison group to see what the campaign really changed.
4. Send. Opened, clicked, bought and unsubscribed are counted for each person.
5. Continue by itself with [Reminders](/reminders): a left cart, a birthday, a product that is back.
!story marketing
> Every person gets only what they allowed ([Topics](/topics), [Consent record](/consent-record)), and never more messages than your [Sending rules](/sending-rules) allow, counted over all channels.
## Something should happen by itself
Modules: all.
1. Open [Automations](/automations) and choose what starts it: a call ends, an order is confirmed, a parcel moves, a deal stands still, a date in a record comes near.
2. Add conditions, then steps: send, wait, assign, change a field, make a record, ask the AI, call another system.
3. Try it with a real record before you switch it on. The [Automation log](/automation-log) shows every run.
!story flows auto
> If you need something that the platform does not know, such as contracts, vehicles or patients, make a [Record type](/record-types) with your own fields. It gets its own pages, rights, automations and reports. No programming.
## The working time of the team
Modules: every company.
1. [Staff forecast](/staff-forecast) calculates from past calls how many agents each hour needs.
2. The [Week plan](/shifts) is filled with one click and published. Agents see it under [My schedule](/my-schedule), swap shifts and ask for leave.
3. They clock in and out in the panel or with their phone. [Who is here](/who-is-here) shows who is late.
4. At the end of the week the supervisor checks the [Time sheets](/time-sheets), approves them and downloads the file for the payroll.
!page /shifts The week plan with what the calls need below it.
!page /time-sheets The hours of a week, with overtime, night hours and breaks.
## The money of the platform
Modules: super admin.
1. A company pays a plan each month. The [Invoice](/platform/invoices) is written and sent by itself; a late payer is reminded, and paused after the days that you decide.
2. Calls, AI answers and SMS are paid from a balance. You set the price for each, by prefix and in blocks of seconds.
3. A company adds money itself under [Balance and usage](/billing), or you add it under [Balances](/platform/balances).
4. At zero, outgoing calls, campaigns and order confirmation wait. Incoming calls still work.
5. [Profit](/platform/profit) subtracts what your providers charged you.
!page /platform/profit What providers charged, what companies paid, and what is left.
## A person wants to see or delete their data
Modules: every company.
1. The person asks on your public page, or you enter the request under [Data requests](/data-requests).
2. The system finds the person in every module by phone, email and record: calls, recordings, chats, orders, invoices, surveys.
3. Download everything as a file, or erase it. Invoices that the law wants you to keep stay without the name.
4. The proof stays under [Proof of deletion](/proof-of-deletion).
!page /data-requests Requests with the days that are left to answer.
## Other systems are connected
| You want | Use |
|---|---|
| Your shop sends orders and products | [Online shops](/shops) and [Chat shops](/chat-shops) |
| HubSpot, Salesforce, Zoho or Pipedrive stays in use | [Other CRMs](/crm-connections), with your own field mapping |
| Slack, Teams, Google Sheets, Zapier, Make or n8n should know | [Connect other tools](/connect) |
| Your software should be told at once | [Webhooks](/webhooks), signed and repeated until they arrive |
| Your software reads or writes data | [API keys](/api-keys) and the [API guide](/api-guide) |
| Excel, Google Sheets or Power BI reads live numbers | [Live data](/live-data) |
| Agents work in your own software and still need the phone | [Dialer for your site](/dialer-sdk) |
| Your own software opens with the right customer at a call | [Links at a call](/call-links) |
# Every page
One entry for each page, in the order of the menu. The line under the name says who sees the page and which module it needs. The pictures show the demo company.
!pages
# What was tested
Testing was done by programs that use the platform like people do: they sign in through the browser, press the buttons, make real phone calls between two telephone systems, and compare the result with the database.
@@TESTS@@
### What the last complete run found
134 of the 146 programs, with the unit tests counted as one, passed at once. The other 12 were looked at one by one and run again until they passed.
- Two were mistakes of the platform. Your own reports could not add up the minutes of the time clock. And “Forgot your password?” promised an email even when no address was typed in. Both are corrected.
- Ten were mistakes of the test programs. Some were older than a feature, such as the recycle bin, some did not wait for the page, and some met the data of a test before them.
- While looking through the pictures of this book, one more was found: in wide lists the buttons at the right were cut off. They now stay in sight.
## What could not be tested here
The other side of these connections was a stand-in that behaves as their documentation says. Before the first customer uses one of them, test it once with a real account.
- A real phone carrier, and encrypted lines of a real carrier. Desk phones of real makers.
- WhatsApp, Messenger, Instagram and ads with a real Meta account; WhatsApp calls.
- Shopify, WooCommerce, Magento and Daraz with a real shop. For Daraz the documentation was not public, so its fields need a check first.
- Stripe, Razorpay, Paystack and other payment services; couriers; SMS services.
- Google, Microsoft and Okta sign-in; Google Search Console; LinkedIn, TikTok and Google Ads.
- The quality of real AI answers, of voices, and of speech in Urdu.
- Thousands of agents at the same time. The rules for work time and robo calls in each country: ask a lawyer.
> Recommended before the first paying customer: one week with one real carrier number, one real WhatsApp number and three real agents.
# Compared with the leading products
We compared the platform with what buyers of call centre, CRM, support and marketing software look for in 2026. The list on the left is what the leading products offer; the main sources stand below.
| What buyers expect | Known from | Here |
|---|---|---|
| Queues by skill, callbacks, live floor, listen, whisper, join | 3CX, RingCentral, Genesys, NICE | Yes. The super admin and the supervisor also change the order of waiting callers by hand |
| Draw the call flow without programming | 3CX, CloudTalk, Genesys | Yes, with a test without a call and earlier versions |
| Calls written down, summed up and scored by AI | NICE, 8x8, RingCentral | Yes, by your own scorecard, and phrases that must or must not be said |
| An AI that answers calls and chats and does things | 8x8, NICE, Intercom | Yes, with any AI service, your own server included |
| Predictive dialer with rules for time zones and daily limits | Five9, NICE | Yes. The pace with hundreds of agents is not proven yet |
| Forecast, shifts, leave and time clock | NICE, Genesys | Yes. The leading products plan several skills at once more exactly |
| Contacts, deals, quotes, invoices, automations | HubSpot, Pipedrive, Salesforce | Yes. Their markets for add-ons are much larger |
| Own record types and fields without programming | Salesforce, HubSpot | Yes, in every plan that you decide |
| Tickets with answer times, help pages, rating | Zendesk, Freshdesk | Yes, with time on tickets and invoices from it |
| Email, SMS, WhatsApp, pop-ups, points, reviews in one place | HubSpot, Klaviyo, Brevo | Yes, with one limit per person over all channels |
| Robo call that confirms an order, risk of the buyer, parcels | Small single tools | Yes, connected with calls, chats and payments. The large products do not have it |
| Many companies, own prices, own brand | Reseller programs of some providers | Yes, this is how the platform is built |
## Gaps that this comparison found, now closed
- A chat between colleagues, with groups and links to customers: [Team chat](/team-chat).
- Invoices for own customers, also repeating ones: [Customer invoices](/customer-invoices).
- A recycle bin for deleted records: [Recycle bin](/recycle-bin).
- Time spent on tickets, with a price: in each [Ticket](/tickets).
- A list of steps for a new company: [Getting started](/getting-started).
- Another system opens with the customer at a call: [Links at a call](/call-links).
- A ticket straight from a chat or a call, and a warning before calling somebody who does not want calls.
## What is not in the platform
- Fax, video meetings and recording of the agent’s screen.
- Native apps for iPhone and Android. The panel works in the browser of the phone, but a phone in the pocket does not ring for calls when the browser is closed.
- Certificates such as SOC 2, ISO 27001, HIPAA or PCI. Large buyers ask for them; they need an auditor, not software.
- A public market where others sell add-ons.
### Sources
8x8, buyer’s checklist 2026: 8x8.com/blog/2026-contact-center-buyers-checklist. NICE, ten features for 2026: nice.com/info/10-call-center-software-features-to-look-for-in-2026. CX Today, buyer’s guide 2026: cxtoday.com. GetVoIP, requirements: getvoip.com/blog/contact-center-software-requirements. RingCentral and 3CX: ringcentral.com/competitors/ringcentral-vs-3cx.html, cloudtalk.io/3cx-vs-ringcentral, justcall.io/hub/compare/3cx-vs-ringcentral. HubSpot and Pipedrive: g2.com. Zendesk and Freshdesk: learn.g2.com/freshdesk-vs-zendesk, zapier.com/blog/zendesk-vs-freshdesk.
