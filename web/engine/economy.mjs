  const CORES = {
    lantern: { name: "매의 등불", d: "직전 당첨과 같은 심볼로 다시 당첨되면 해당 유닛을 한 명 더 소환" },
    mirror: { name: "달빛 거울", d: "당첨에 실패해도 같은 심볼이 4개 이상이면 다이아 1개 획득" },
    crown: { name: "낡은 왕관", d: "가장 많이 가진 클래스의 등장 확률 크게 증가" },
    clover: { name: "네잎클로버", d: "와일드(만능) 심볼이 더 자주 나와요" },
    dice: { name: "은빛 주사위", d: "웨이브마다 첫 스핀이 무료" },
    hourglass: { name: "모래시계", d: "넛지를 웨이브마다 한 번 더 쓸 수 있어요" },
    horseshoe: { name: "편자", d: "줄이 맞을 때마다 골드 +30" },
    banner: { name: "군기", d: "내 모든 유닛 공격력 +12%" },
    anvil: { name: "모루", d: "새로 소환된 유닛 체력 +20%" },
    gemstone: { name: "보석 원석", d: "웨이브를 방어할 때마다 다이아 +1" },
    skull_coin: { name: "해골 금화", d: "웨이브 시작마다 골드 +45" },
    compass: { name: "나침반", d: "유닛 보유 한도 +1" }
  };
  const CORE_IDS = Object.keys(CORES);
  const ITEMS = {
    charm_fire: { name: "화염 부적", d: "아군 전체 공격력 +10%", g: 120, m: 0, atk: 10 },
    sun_amulet: { name: "태양 목걸이", d: "아군 전체 체력 +15%", g: 0, m: 2, hp: 15 },
    hood: { name: "수호 두건", d: "아군 전체 방어력 +1", g: 90, m: 0, def: 1 },
    twin_swords_fire: { name: "불꽃 쌍검", d: "아군 전체 공격력 +18%", g: 0, m: 1, atk: 18 },
    dice_pair: { name: "상아 주사위", d: "웨이브마다 무료 스핀 +1", g: 75, m: 0, free: 1 },
    potion_red: { name: "붉은 물약", d: "아군 전체 체력 +8%", g: 60, m: 0, hp: 8 },
    scroll: { name: "봉인 두루마리", d: "소지 중 웨이브 보상 골드 +25%", g: 100, m: 0, bonus: 25 },
    key: { name: "황금 열쇠", d: "다이아 즉시 +2", g: 150, m: 0, gem: 2 },
    purse: { name: "금화 주머니", d: "골드 즉시 +160", g: 0, m: 1, gold: 160 },
    tome: { name: "마도서", d: "스핀 비용 -10", g: 130, m: 0, cheap: 10 },
    boots: { name: "날개 장화", d: "아군 전체 공격 속도 +10%", g: 110, m: 0, spd: 10 },
    potion_blue: { name: "푸른 물약", d: "아군 전체 방어력 +2", g: 0, m: 1, def: 2 }
  };
  const ITEM_IDS = Object.keys(ITEMS);

export { CORES, CORE_IDS, ITEMS, ITEM_IDS };
