import type { Locale } from '../i18n'

// Made-up stories for the prototype. Index i in English and Korean is the same story.
// They are short, gentle, and name no real person.
export const STORIES: Record<Locale, string[]> = {
  en: [
    'I finally slept through the night. It is a small thing, but today it feels enormous.',
    'For my grandmother, who hummed while she cooked. The kitchen is quiet now, but I still hear it.',
    'I start a new job on Monday. I am scared, and I am going anyway.',
    'Thank you to the stranger who held the door and smiled when I was close to tears.',
    'Three years today. I still set two cups out in the morning. I am learning to put one away.',
    'My dog is old and slow now, and every walk is a gift. We went all the way to the pond today.',
    'I am not okay yet, but I got out of bed and opened the window. That counts.',
    'To whoever reads this: you made it through today. That is enough.',
    'We brought our daughter home from the hospital this morning. The house feels brand new.',
    'I forgave someone today. Not for them. For me. It feels lighter already.',
    'Missing my brother more than usual tonight. I lit this so the dark feels less big.',
    'I finished the painting I abandoned two years ago. It is not perfect. It is mine.',
    'The rain stopped and the whole street smelled like earth. I stood there and just breathed.',
    'To my old friend, wherever life has taken you: I hope you are warm and well.',
    'I said sorry first, for once. The silence between us finally broke.',
    'Today I walked past the place where we used to sit. I smiled instead of crying.',
    'Learning to be gentle with myself, one small day at a time.',
    'The tomatoes I planted in spring finally ripened. I ate one still warm from the sun.',
    'For everyone working a night shift tonight, and for the people waiting for them at home.',
    'My mother recognised me today, and we had tea together. I will remember it for a long time.',
    'I do not have the words. I just wanted a little light to exist somewhere tonight.',
    'The test results came back clear. I cried in the car park and then I laughed.',
    'Sixteen years of marriage and he still leaves me notes. I am so grateful for the small things.',
    'Moving to a new city alone. If you are reading this, wish me a soft landing.',
  ],
  ko: [
    '드디어 밤새 한 번도 깨지 않고 잤어요. 작은 일이지만 오늘은 정말 크게 느껴져요.',
    '요리하면서 늘 콧노래를 부르시던 할머니께. 부엌은 이제 조용하지만, 아직도 그 소리가 들려요.',
    '월요일부터 새 직장에 나가요. 무섭지만, 그래도 가 보려고요.',
    '눈물이 날 것 같던 날 문을 잡아 주고 웃어 주신 낯선 분께, 고맙습니다.',
    '오늘로 삼 년이에요. 아침마다 아직도 컵을 두 개 꺼내요. 하나는 넣어 두는 연습을 하고 있어요.',
    '우리 강아지는 이제 늙고 느려졌고, 산책 한 번 한 번이 선물이에요. 오늘은 연못까지 갔어요.',
    '아직 괜찮지는 않지만, 오늘은 침대에서 일어나 창문을 열었어요. 그것도 해낸 거예요.',
    '이 글을 읽는 당신에게: 오늘 하루를 버텨 냈어요. 그걸로 충분해요.',
    '오늘 아침 우리 딸을 안고 병원에서 집으로 돌아왔어요. 집이 완전히 새로워 보여요.',
    '오늘 누군가를 용서했어요. 그 사람을 위해서가 아니라 나를 위해서요. 벌써 마음이 가벼워요.',
    '오늘 밤은 형이 유난히 보고 싶어요. 어둠이 덜 커 보이라고 이 촛불을 켰어요.',
    '이 년 전에 내팽개쳐 둔 그림을 끝냈어요. 완벽하진 않지만 내 그림이에요.',
    '비가 그치고 온 동네에서 흙냄새가 났어요. 그냥 서서 숨을 쉬었어요.',
    '어디에 있든 오랜 친구에게: 따뜻하고 건강하길 바라요.',
    '이번에는 내가 먼저 미안하다고 말했어요. 우리 사이의 침묵이 드디어 깨졌어요.',
    '오늘 우리가 자주 앉던 자리를 지나갔어요. 울지 않고 웃을 수 있었어요.',
    '나에게 조금 더 다정해지는 법을 배우는 중이에요. 하루에 하나씩, 천천히.',
    '봄에 심은 토마토가 드디어 익었어요. 햇볕에 아직 따뜻한 걸 하나 먹었어요.',
    '오늘 밤 야간 근무를 서는 모든 분들과, 집에서 그분들을 기다리는 사람들에게.',
    '오늘 엄마가 나를 알아보셨고, 우리는 같이 차를 마셨어요. 오래오래 기억할 거예요.',
    '할 말이 떠오르지 않아요. 그냥 오늘 밤 어딘가에 작은 빛이 있었으면 해서요.',
    '검사 결과가 깨끗하게 나왔어요. 주차장에서 울다가 웃었어요.',
    '결혼한 지 십육 년인데 남편은 아직도 쪽지를 남겨요. 작은 것들에 정말 감사해요.',
    '혼자 새로운 도시로 이사해요. 이 글을 읽는다면, 제가 부드럽게 착륙하길 빌어 주세요.',
  ],
}

function hash(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** The mock story for a candle id: stable, and the same story in every language. */
export function getStory(id: string, locale: Locale): string {
  return STORIES[locale][hash(id) % STORIES.en.length]
}
