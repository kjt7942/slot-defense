# 승리 엔딩 아트

최종 보스를 쓰러뜨렸을 때 표시하는 가로형 모바일 엔딩 화면용 이미지다. 두 이미지는 내장 ImageGen으로 생성했으며, `web/img/loading/defense.webp`를 캐릭터 디자인과 채색 참고용으로 사용했다.

| 파일 | 크기 | 용량 | 용도 |
| --- | --- | ---: | --- |
| `victory.webp` | 2340 × 1080 | 435,786바이트 | 전체 화면 배경 |
| `trophy.webp` | 384 × 384 | 77,768바이트 | 왕관, 월계수, 보석을 넣은 투명 배경 트로피 |

배경의 상단 중앙 하늘은 제목 영역, 하단 중앙의 어두운 돌바닥은 보상과 버튼 영역이다. 생성된 1896 × 830 배경을 중앙에서 13:6 비율로 잘라 2340 × 1080으로 확대하고 WebP 품질 89로 저장했다. 양옆 프레임에 배치된 깃발, 궁수의 망토 끝, 보물 상자 일부는 화면 가장자리에 걸친다. 트로피는 1254 × 1254 원본을 384 × 384로 축소한 뒤 WebP의 알파 채널을 보존했다. 최종 WebP 두 장을 열어 시각적으로 확인했다.

## 생성 프롬프트

### 승리 배경

> Use case: illustration-story. Asset: a new full-bleed victory ending background for a landscape mobile fantasy defense game, ultra-wide 13:6 composition around 2340×1080. Use the attached loading image as the reference for its three heroes and polished hand-painted chibi-fantasy style. Paint the knight with its distinctive brushed silver barred helmet, sweeping red plume and gold-trim scarlet cape, and the brown-haired archer with feathered green hood and a gold-trim recurved bow, cheering together on the left third. The violet-eyed blonde mage with floppy gold-trim purple witch hat, purple robe and amethyst wand cheers on the right third near a glittering pile of gold coins, an open treasure chest and gems. Give all three jubilant smiling expressions and large readable chibi silhouettes. They celebrate on a hilltop fortress courtyard with stone ramparts under golden sunrise. Red and gold heraldic banners frame the outer edges. Fireworks burst in the outer sky with small golden confetti concentrated around the heroes. Warm gold rim lights, rich jewel colors and amber/violet shadows, lively hand-painted game illustration with crisp readable silhouettes and detailed materials. Reserve the top center (central 46% width, top 28% height) as an uninterrupted quiet, low-contrast sky gradient with soft cloud haze for a separate large title. Reserve the bottom center (central 45% width, bottom 28% height) as a quiet, dark, low-contrast shaded stone foreground for separate rewards and a button. Keep the three faces and raised gear well inside the overall frame to permit a modest aspect-ratio crop. Strictly clean image: no text, letters, numbers, writing, watermarks or UI.

### 트로피

> Use case: stylized-concept. Asset: single centered square RPG victory trophy icon on true transparent background, using the attached chibi fantasy game loading illustration as style reference, especially the ornamental gold filigree, gilded laurel and amethyst gems. An ornate golden trophy cup with a royal crown-shaped rim, a broad symmetrical pair of laurel fronds rising around the cup, a large central faceted ruby-purple jewel and smaller jewel inlays. Give it a short ornamented gold pedestal. Front-facing, isolated, strong recognizable silhouette at small game UI sizes, fully contained with about 9% empty transparent padding on every side. Rich hand-painted polished gold, sunlit gold highlights, deep bronze and warm violet shadows, polished vibrant hand-painted chibi fantasy game icon. No floor, no external glow, no background, no text, no letters, no numbers, no marking, no watermark. Preserve true alpha transparency around and inside openings.
