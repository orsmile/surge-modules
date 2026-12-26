- 部分天氣程式碼修改自 [iRingo](https://github.com/VirgilClyne/iRingo/tree/main)

## Surge 與 Loon

| 功能 | Surge 模組 | Loon 插件 |
| --- | --- | --- |
| HiNet Fastly 東京 | [訂閱](https://orsmile.github.io/surge-modules/modules/hinet-fastly-tokyo.module) | [訂閱](https://orsmile.github.io/surge-modules/loon/hinet-fastly-tokyo.plugin) |
| Google Maps → Apple Maps | [訂閱](https://orsmile.github.io/surge-modules/modules/google-maps-to-apple-maps.module) | [訂閱](https://orsmile.github.io/surge-modules/loon/google-maps-to-apple-maps.plugin) |

Fastly 使用系統 DNS，東京節點取決於家中 DNS 設定。地圖插件的短網址導向需要啟用腳本及 maps.app.goo.gl 的 MITM。手動執行可用腳本參數傳入網址。診斷紀錄可能包含位置，請勿公開。

兩個平台共用 modules 內的定義與 scripts 內的 JavaScript。修改來源後執行以下指令，推送至 main 後 GitHub Actions 會在測試通過後部署 dist 至 Pages。

~~~sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
~~~
