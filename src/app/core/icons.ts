import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

// 24 x 24 strokes, drawn for this app.
const P: Record<string, string> = {
  speaker: 'M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11',
  clipboard: 'M9 4.500H6.500A1.500 1.500 0 0 0 5 6v13.500A1.500 1.500 0 0 0 6.500 21h11a1.500 1.500 0 0 0 1.500-1.500V6a1.500 1.500 0 0 0-1.500-1.500H15M9 3h6v3.500H9zM8.500 12h7M8.500 16h4.500',
  print: 'M7 9V3.500h10V9M7 17H5a1.500 1.500 0 0 1-1.500-1.500v-5A1.500 1.500 0 0 1 5 9h14a1.500 1.500 0 0 1 1.500 1.500v5A1.500 1.500 0 0 1 19 17h-2M7 14h10v6.500H7z',
  hash: 'M9 4 7 20M17 4l-2 16M4 9h16M4 15h16',
  branch: 'M12 21v-7M12 14C12 9 6 11 6 5M12 14c0-5 6-3 6-9M3 8l3-3 3 3M15 8l3-3 3 3',
  car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M6 16v2.500M18 16v2.500M7.500 14h.01M16.500 14h.01',
  tool: 'M14.500 6.500a4 4 0 0 1 5-1l-3 3 1 2 2 1 .500-.500a4 4 0 0 1-5.500 3L8 20.500 3.500 16l6.500-6.500a4 4 0 0 1 4.500-3z',
  house: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  heart: 'M12 20S4 15 4 9.500A4 4 0 0 1 12 7.500 4 4 0 0 1 20 9.500C20 15 12 20 12 20z',
  minus: 'M5 12h14',
  coins: 'M9 11c3.300 0 6-1.300 6-3s-2.700-3-6-3-6 1.300-6 3 2.700 3 6 3zM3 8v4c0 1.700 2.700 3 6 3M15 8v2.500M15 19c3.300 0 6-1.300 6-3s-2.700-3-6-3-6 1.300-6 3 2.700 3 6 3zM9 16v2c0 1.700 2.700 3 6 3s6-1.300 6-3v-2',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  book: 'M5 4h13a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  route: 'M6 21a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18 8a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8.500 18.500H16a3.500 3.500 0 0 0 0-7H8a3.500 3.500 0 0 1 0-7h7.500', alert: 'M12 4 2.500 20h19zM12 10v4M12 17v.5',
  code: 'm8 7-5 5 5 5M16 7l5 5-5 5',
  callback: 'M9 5 5 9l4 4M5 9h8a6 6 0 0 1 6 6v4', ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.600 5.600l12.800 12.800', flag: 'M6 21V4h11l-2 4 2 4H6', list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01',
  store: 'M4 10 5.500 4h13L20 10M4 10a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0 2.700 2.700 0 0 0 5.300 0M5.500 13v7h13v-7M10 20v-4h4v4', form: 'M5 4h14v16H5zM8 8h8v3H8zM8 15h5', clip: 'M19 11l-7.500 7.500a4.500 4.500 0 0 1-6.400-6.400L13 4.200a3 3 0 0 1 4.300 4.300l-7.800 7.800a1.500 1.500 0 0 1-2.200-2.200L14 7.500',
  home: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  headset: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 14a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2zM17 19c0 1.5-2 2-4 2',
  inbox: 'M4 13 6.500 5h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h5l1 2h4l1-2h5',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  users: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.500 3-6 6.500-6s6.500 2.500 6.500 6M16 4.300a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.500 2.700 3.500 5.500',
  columns: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  check: 'm4 12.500 5 5L20 6.500',
  ticket: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10',
  broadcast: 'M12 13a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM8 15.500a5.500 5.500 0 0 1 0-8M16 7.500a5.500 5.500 0 0 1 0 8M5 18.500a10 10 0 0 1 0-14M19 4.500a10 10 0 0 1 0 14M12 13v8',
  truck: 'M2 6h12v10H2zM14 10h4l4 4v2h-8zM7 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17.500 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  bag: 'M5 8h14l1 12H4zM9 8V7a3 3 0 0 1 6 0v1M9 14l2 2 4-4',
  send: 'M21 3 10 14M21 3l-7 18-4-7-7-4z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  history: 'M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5M12 7v5l3 2',
  chart: 'M4 20V4M4 20h16M8 16v-4M12.500 16V8M17 16v-6',
  flow: 'M4 4h6v5H4zM14 15h6v5h-6zM14 4h6v5h-6zM10 6.500h4M7 9v6a2.500 2.500 0 0 0 2.500 2.500H14',
  queue: 'M4 6h16M4 12h11M4 18h7M18 15v6M15 18h6',
  aicall: 'M4 6h3.500l1.800 4.300-2.200 1.400a10 10 0 0 0 5.200 5.200l1.400-2.200 4.300 1.800V20a1 1 0 0 1-1 1A14 14 0 0 1 3 7a1 1 0 0 1 1-1zM16.500 2.500l1.200 3.300 3.300 1.200-3.300 1.200-1.200 3.300-1.200-3.300L12 7l3.300-1.200z',
  user: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 21c0-4 3.300-7 7.500-7s7.500 3 7.500 7', phone: 'M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z',
  hangup: 'M3 14.500c0-6 18-6 18 0v2l-5 .5-.5-3a13 13 0 0 0-7 0L8 17l-5-.5z',
  plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  phonechat: 'M21 11.500a8.500 8.500 0 0 1-12.300 7.600L4 20.500l1.400-4.600A8.500 8.500 0 1 1 21 11.500zM9.500 8.500c-.6 3 3 6.500 6 6l.7-1.700-2-1.200-1 .8c-.9-.4-1.600-1.100-2-2l.8-1-1.200-2z',
  shield: 'M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6zM9 12l2 2 4-4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', down: 'm6 9 6 6 6-6', right: 'm9 6 6 6-6 6', left: 'm15 6-6 6 6 6', up: 'm6 15 6-6 6 6',
  dots: 'M5 12h.01M12 12h.01M19 12h.01', edit: 'M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  pause: 'M8 5v14M16 5v14', play: 'M7 4.500v15L19 12z', mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM5 12a7 7 0 0 0 14 0M12 19v3', micoff: 'M9 9v3a3 3 0 0 0 4.500 2.600M15 11V6a3 3 0 0 0-5.700-1.300M5 12a7 7 0 0 0 11 5.700M19 12a7 7 0 0 1-.6 2.800M12 19v3M4 4l16 16',
  transfer: 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4', park: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM10 17V7h3a3 3 0 0 1 0 6h-3', keypad: 'M6 5h.01M12 5h.01M18 5h.01M6 11h.01M12 11h.01M18 11h.01M6 17h.01M12 17h.01M18 17h.01M12 21h.01',
  merge: 'M6 4v4c0 4 6 4 6 9v3M18 4v4c0 4-6 4-6 9M9 17l3 3 3-3', ear: 'M7 10a5 5 0 0 1 10 0c0 4-4 4-4 7.500A2.500 2.500 0 0 1 8.500 19M10 10a2 2 0 0 1 4 0c0 1.500-2 2-2 3.500', whisper: 'M4 5h16v11H9l-5 4zM9 10.500h6', barge: 'M12 4v9M8 9l4 4 4-4M4 15v4h16v-4',
  record: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', star: 'm12 4 2.400 5 5.600.700-4 3.900 1 5.400-5-2.700L7 19l1-5.400-4-3.900 5.600-.700z',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6', tag: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500h.01', file: 'M6 3h8l4 4v14H6zM14 3v4h4', upload: 'M12 16V4M7 9l5-5 5 5M4 17v3h16v-3', download: 'M12 4v12M7 11l5 5 5-5M4 17v3h16v-3', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', refresh: 'M20 11a8 8 0 0 0-14.500-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 4l1.500-2M20 20v-5h-5',
  filter: 'M4 6h16M7 12h10M10 18h4', cols: 'M4 5h16v14H4zM9.500 5v14M14.500 5v14', bookmark: 'M7 4h10v16l-5-4-5 4z',
  building: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3', database: 'M12 9c4 0 7-1.300 7-3s-3-3-7-3-7 1.300-7 3 3 3 7 3zM5 6v12c0 1.700 3 3 7 3s7-1.300 7-3V6M5 12c0 1.700 3 3 7 3s7-1.300 7-3', card: 'M3 6h18v12H3zM3 10h18M7 15h3', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M5 19l1.400-1.400M17.600 6.400 19 5', moon: 'M20 14A8.500 8.500 0 0 1 10 4a8.500 8.500 0 1 0 10 10z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', out: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9', in: 'M17 7 7 17M7 9v8h8', outgoing: 'M7 17 17 7M9 7h8v8', swap: 'M7 7h10l-3-3M17 17H7l3 3', missed: 'M4 7l8 7 8-7M4 7v5M4 7h5', warn: 'M12 4 2.500 20h19zM12 10v4M12 17h.01', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01', undo: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6', redo: 'm15 7 5 5-5 5M20 12H10a6 6 0 0 0-6 6',
  sms: 'M7 3h10a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 17 21H7a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 7 3zM8.500 7.500h7M8.500 11h4.500M10.500 18h3', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', coffee: 'M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 9h2a2 2 0 0 1 0 5h-2M8 3v2M12 3v2', voicemail: 'M7 15a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM17 15a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM7 15h10', key: 'M15 13a4.500 4.500 0 1 0-4.300-3.200L4 16.500V20h3.500v-2.500H10V15l1.300-1.300A4.500 4.500 0 0 0 15 13z', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', bolt: 'M13 3 5 14h6l-1 7 8-11h-6z', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01', volume: 'M5 9h3l5-4v14l-5-4H5zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', menu: 'M4 7h16M4 12h16M4 17h16', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', split: 'M12 20v-7M12 13 5 5M12 13l7-8M5 9V5h4M15 5h4v4', chat: 'M4 5h16v11H9l-5 4z', box: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
};
const BRAND: Record<string, string> = {
  whatsapp: '<path fill="#3f69cf" d="M12 2a10 10 0 0 0-8.600 15L2 22l5.200-1.400A10 10 0 1 0 12 2z"/><path fill="#fff" d="M8.900 6.900c-.2-.5-.4-.5-.7-.5h-.6c-.2 0-.5.100-.8.400-1 1-1.200 2.500-.3 4.200 1.700 3.200 4.500 5.400 7.700 6 1.700.300 3.200-.600 3.500-1.900.100-.5.100-.900 0-1l-2.700-1.300c-.3-.1-.5-.1-.7.200l-.9 1.100c-.2.200-.4.200-.7.100-1.700-.7-3-1.800-4-3.500-.2-.3 0-.5.100-.6l.6-.7.300-.6c.1-.2 0-.4 0-.5z"/>',
  linkedin: '<rect x="2" y="2" width="20" height="20" rx="4" fill="#0a66c2"/><circle cx="7.300" cy="7.300" r="1.500" fill="#fff"/><path fill="#fff" d="M6 10h2.600v8H6zM10.300 10h2.500v1.100c.5-.8 1.400-1.300 2.500-1.300 2.100 0 3 1.300 3 3.500V18h-2.600v-4.200c0-1.100-.4-1.800-1.300-1.800-1 0-1.500.7-1.500 1.800V18h-2.600z"/>',
  tiktok: '<rect x="2" y="2" width="20" height="20" rx="6" fill="#111318"/><path fill="none" stroke="#fff" stroke-width="2.100" stroke-linecap="round" d="M13 6v8.700a2.800 2.800 0 1 1-2.800-2.800M13 6c.3 2.200 1.700 3.500 3.800 3.700"/>',
  youtube: '<rect x="1.500" y="5" width="21" height="14" rx="4.500" fill="#e02f2f"/><path fill="#fff" d="m10 9 5.200 3L10 15z"/>',
  business: '<path fill="#1a63d8" d="M4.500 3h15L21.500 9a3 3 0 0 1-1.500 2.600V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8.400A3 3 0 0 1 2.500 9z"/><path fill="#fff" d="M9.500 14h5v7h-5z"/><path fill="none" stroke="#fff" stroke-width="1.400" d="M3 9.200h18"/>',
  facebook: '<circle cx="12" cy="12" r="10" fill="#1877f2"/><path fill="#fff" d="M13.400 21.900v-7.600h2.500l.5-3h-3V9.400c0-.9.400-1.600 1.700-1.600h1.400V5.200s-1.200-.2-2.400-.2c-2.500 0-4 1.500-4 4.100v2.200H7.500v3h2.600v7.600z"/>',
  instagram: '<rect x="2" y="2" width="20" height="20" rx="6" fill="#d62f7f"/><rect x="6" y="6" width="12" height="12" rx="4" fill="none" stroke="#fff" stroke-width="1.800"/><circle cx="12" cy="12" r="2.800" fill="none" stroke="#fff" stroke-width="1.800"/><circle cx="15.800" cy="8.200" r="1" fill="#fff"/>',
  ads: '<rect x="2" y="2" width="20" height="20" rx="6" fill="#4a63c9"/><path d="M7 13.500v-3l8-4v11l-8-4zm2 0v4M17.500 10v4" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>',
};

@Component({
  selector: 'sy-icon', changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" fill="none" [attr.stroke]="stroke()" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" [innerHTML]="inner()"></svg>',
  styles: ':host{display:inline-grid;place-items:center;flex:none}svg{display:block}',
})
export class Icon {
  name = input.required<string>();
  size = input(18);
  private san = inject(DomSanitizer);
  stroke = computed(() => (this.name() in BRAND ? null : 'currentColor'));
  // Only the constants above end up here, never data.
  inner = computed(() => this.san.bypassSecurityTrustHtml(BRAND[this.name()] ?? `<path d="${P[this.name()] ?? P['info']}"/>`));
}
