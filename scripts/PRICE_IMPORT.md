# v0.31 개발 DB 제품 가져오기

입력: 루트의 `swchoice_price.xlsx`, Sheet1 A1:D124 (제품 123개).
대상: `swchoiceDev`만 허용하며 원본 엑셀은 수정하지 않습니다.

- 품명 → name (원문 유지)
- 출하가 → headOfficeCost
- 내 원가 → purchaseCost (출하가의 85%인 저장된 수식 결과 검증)
- 판매가 → defaultSalePrice
- 별도 열이 없는 브랜드/규격/색상/재고 → 미지정/빈 문자열/기본/0

사용자 확인 완료: B87=2.43 → 2430원, B90=2.74 → 2740원으로 수정합니다.
두 제품의 내 원가는 출하가의 85%로 다시 계산하며 금액은 원 단위 반올림합니다.

Windows PowerShell과 Node.js를 사용합니다. PowerShell 실행 정책 옵션은 추출 자식 프로세스에만 적용되며 시스템 설정을 바꾸지 않습니다.

```text
node scripts/import-dev-prices.mjs
node scripts/import-dev-prices.mjs --round --correct-two-prices
node --env-file=.env.local scripts/import-dev-prices.mjs --check --round --correct-two-prices
node --env-file=.env.local scripts/import-dev-prices.mjs --apply --round --correct-two-prices
```

기본 실행은 검토용입니다. `--round`는 원 단위 반올림, `--floor`는 버림입니다.
`--correct-two-prices`는 두 출하가를 2430/2740으로 수정하고 내 원가를 다시 계산합니다.
확인된 옵션에 `--apply`를 추가하면 제품과 기본 색상을 하나의 트랜잭션으로 등록합니다.
원본 파일 해시, 셀의 원래 금액, 적용 정책을 제품의 priceImport에 보관합니다.
동일 이름의 기존 제품은 같은 원본과 같은 금액인지 확인하며, 충돌 시 전체 작업을 중단합니다.
동일 입력의 재실행은 이미 등록된 제품을 건너뜁니다. 기존 재고/거래는 변경하지 않습니다.
