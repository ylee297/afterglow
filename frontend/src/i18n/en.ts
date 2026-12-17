// English is the default language and the fallback for every missing key.
export const en = {
  'lake.label': 'Candle lake',
  'error.webgl': 'Afterglow needs WebGL to show the lake. Please try another browser or device.',
  'error.contextLost': 'The graphics context was lost. Please reload the page.',

  'light.button': 'Light a candle',
  'zoom.in': 'Zoom in',
  'zoom.out': 'Zoom out',

  'menu.open': 'Menu',
  'menu.close': 'Close menu',
  'menu.language': 'Language',
  'menu.candles': 'Candles on the lake',
  'menu.mine': 'My candles',
  'menu.about': 'About Afterglow',
  'menu.calm': 'Calm mode (less motion)',

  'about.title': 'About Afterglow',
  'about.tagline': 'Light a candle. Leave a star. Build a universe.',
  'about.public': 'Every candle you light is public. Anyone visiting the lake can read it.',
  'about.life':
    'A candle burns for 24 hours. Each person who adds light gives it one more hour, up to 7 days in all.',
  'about.retention':
    'When a candle goes out it is deleted, unless you chose to keep it as a private star. A private star is never shared publicly.',
  'about.anonymous':
    'You are anonymous. This browser remembers you. If you clear your browser data you can no longer manage your candles, and they cannot be recovered.',
  'about.mock': 'This is a prototype. The stories are made up and nothing you do is saved.',
  'about.close': 'Close',

  'detail.label': 'Candle',
  'detail.remaining': 'Burns for about {duration}',
  'detail.out': 'This candle has gone out.',
  'detail.support': 'Add light',
  'detail.supported': 'You added light',
  'detail.own': 'This is your candle',
  'detail.report': 'Report',
  'detail.reported': 'Thank you for letting us know.',
  'detail.delete': 'Delete',
  'detail.close': 'Close',
  'detail.preserve': 'You chose to keep this as a private star.',

  'err.ownCandle': "You can't add light to your own candle.",
  'err.alreadySupported': "You've already added light to this candle.",
  'err.empty': 'Write something first.',
  'err.tooLong': 'That is over 280 characters.',

  'confirm.delete': 'Delete this candle? It will disappear from the lake.',
  'confirm.yes': 'Delete',
  'confirm.no': 'Keep it',

  'form.title': 'Light a candle',
  'form.placeholder': 'What do you want to say?',
  'form.emotion': 'How does it feel?',
  'form.preserve': 'Keep it as a private star after it goes out',
  'form.preserveHelp': 'Only you can see it. It is not shared publicly.',
  'form.note': 'Your candle is public while it burns. Anyone can read it. You stay anonymous.',
  'form.crisis': "If you're struggling right now, you are not alone. Please reach out to a local support line.",
  'form.submit': 'Light it',
  'form.cancel': 'Cancel',
  'form.counter': '{count}/280',

  'emotion.peace': 'Peace',
  'emotion.hope': 'Hope',
  'emotion.love': 'Love',
  'emotion.comfort': 'Comfort',
  'emotion.remembrance': 'Remembrance',
  'emotion.healing': 'Healing',
  'emotion.gratitude': 'Gratitude',

  'list.title': 'Candles on the lake',
  'list.empty': 'No candles yet.',
  'list.more': 'Show more',
  'mine.title': 'My candles',
  'mine.empty': "You haven't lit a candle yet.",

  'live.lit': 'Your candle is lit.',
  'live.added': 'Light added.',
  'live.deleted': 'Your candle was deleted.',
  'live.gone': 'This candle has gone out.',
} as const

export type MessageKey = keyof typeof en
