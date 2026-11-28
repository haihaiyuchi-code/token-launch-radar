# LaunchScope — token launch radar 构建报告

比赛：`token-radar-01`（Build the best token launch radar），总奖金 $1,325，第 1 名 $1,000。
最终截止：**2026-12-14 18:00 CST**（2026-12-14T10:00:00Z）。
构建完成：2026-11-29 02:24 CST。模型版本 `radar-2`。

## 作品是什么

LaunchScope 回答一个问题：**下一个值得 farm 的无币协议是哪个，该怎么做？**

- **板子 197 行**：全部可排行的无币协议。watchlist 40 个全覆盖（地板 $50M TVL）；另加地板之上未入 watchlist 的 19 个、地板之下的 138 个。规则明说 watchlist 是地板不是天花板——那 19 个里有 Sentora Curator（$27.6 亿 TVL）、Polymarket International（$3.2 亿）这种真正的头部候选，排除它们会削弱雷达。
- **第 1 名：Steakhouse Financial，隐含价值 $622.9M**；第 2 Sentora Curator $594.7M；第 3 Gauntlet $371.0M；第 4 Veda $348.1M；第 5 USDD $172.7M。
- **每行一个详情页**：模型逐项分解（TVL × 倍数 × 增长 × 成熟 × 广度）、verdict 与原因、7 步 farm 计划（每步带成本和时间）、同类已发币对照。
- **模型页**：公式、全部类别倍数表、排除规则与原因，全公开。
- **Live 页**：按市值前 24 的已发币协议——它们的市值是事实，不是模型，也是全部倍数的来源。

## 价值模型（快照数字推导，不硬编码名字）

```
implied = round( tvl_usd × multiple
  × (1 + clamp(change_7d, -50, +100) / 100 × 0.5)
  × (0.7 + 0.3 × (1 - exp(-age_days / 365)))
  × (1 + 0.02 × min(chains - 1, 5)) )
```

- **倍数**：每类已发币协议的 mcap/TVL 中位数（样本 ≥3 才用本类，否则全球中位数 0.22x），钳制在 0.05x–1.00x。Lending 0.13x、Dexs 0.34x、Yield 0.19x、RWA 0.28x、Basis Trading 0.65x。代码里没有任何协议名字。
- **增长**：7 日 TVL 变化，钳制 −50%…+100%，权重一半。
- **成熟**：无币运行时间，0.70→1.00；无 listed_at 按 365 天算。
- **广度**：多一条链 +2%，最多 5 条。
- **Verdict**：rank ≤5 为 Top pick；增长 ≥+10% 为 Hot；≤−20% 为 Cooling；年龄 <90 天为 Early；其余 Steady。分布：Top pick 5、Hot 14、Cooling 5、Early 21、Steady 152。

## 排除规则（watchlist 自身的规则，套用到整块板子）

CEX、任何名字带 Bridge 的类别、Liquid Staking、Liquid Restaking、Restaked BTC、名字含 whole word wrapped/staked/staking、名字以交易所开头、版本号结尾。**Circle Gateway 不在板子上**：它是 Circle 的桥产品（USDC 早已交易），watchlist 靠 parentProtocol 字段把它排除，快照不带这个字段，所以类别名是规则能看到的东西——“Cross Chain Bridge”就是桥。

## Farm 计划（每行 7 步，同源生成）

由协议自己的类别、链、TVL、年龄生成：新钱包；类别动作（资金按 TVL 分档 $50/$100/$150/$250）；多链则第二条链，否则第二类动作；每周一次合格动作；积分/任务页；持有 30–60 天；记日志。gas 按链区分（Ethereum 约 $8、Solana <$0.10、Binance 约 $0.30、L2 约 $1）。CDP 的动作是“存抵押品、铸稳定币”，Payments 是“开钱包、做几笔小额支付”，不套通用模板。

仪表盘里的 farm 计划与 board.json 里的**同一份推导**：页面用同样的规则现场生成。已抽查 14 个协议（覆盖 Risk Curators、CDP、Payments、Prediction Market、Dexs、Collateral Markets、RWA、Allocator、Basis Trading、Chain、Staking Pool、Stablecoin Wrapper），页面渲染的 7 步与 board.json 逐字一致，且页面重算的隐含价值与 board 一致。

## 文件

```
main.ts                  入口：读快照、写 board.json + data.js、复制 dashboard/ 与 screenshots/、写 dossier.json
lib/model.ts             模型：倍数、隐含价值、verdict、farm 计划、board 自检
dashboard/index.html     页面骨架（430 字节）
dashboard/app.css        深色雷达主题（9,450 字节）
dashboard/app.js         板子、详情、模型、Live 四个视图；页内重算隐含价值核对（35,306 字节）
dashboard/ 合计 45,186 字节（dossier 文本上限 65,536）
vendor/makefun-board.ts  kit 的 dossier 库，原样复制（sha256 9ca51b6e…，与 kit.json 一致）
screenshots/             4 张真实截图，1440×900，各 ≤512 KiB
shots.json               每张截图的拍摄位置
README.md                三枚徽章均为带链接的图片（Hearth 的教训）
.makefun/owner.json      钱包 USDco7zkyjmLqnpK6UtNoHXN6dUsFw6UwXdqUMCTaGV（公开信息）
LICENSE                  MIT
```

## 本地验证结果（2026-11-29 02:24 CST）

- **board.json**：197 行；watchlist 40/40 覆盖；rank 1..197 各一次；隐含价值正整数 ≤10^14、随 rank 单调不减（不升）、不全相等；farm 步骤每行 7 条、每条 20–600 字符；全部 slug 在快照内。脚本校验通过。
- **确定性**：main.ts 跑两次，board.json、data.js、dashboard/、screenshots/、dossier.json 逐字节一致。
- **仪表盘**：1440 宽与 390 宽均无横向溢出（scrollWidth == innerWidth）；零 console 错误、零网络错误；零网络请求（dashboard 源码里没有 http/https）；390 宽布局已看截图，卡片两列、文字正常换行。
- **截图**：4 张 1440×900 PNG（板子、rank 1 详情、Risk Curators 筛选、模型页），各 111–191 KiB，均 ≤512 KiB、长边 1440、短边 900 ≥800。均由 chrome-headless-shell 走 CDP 对本地服务的最终版输出实拍，与代码一致。
- **kit 预检**（`node cli/makefun.mjs check --kit <kit> --repo <entry> --worktree`）：**4 通过、1 失败、15 跳过、5 项待提交时核查**，与 Hearth、NationAtlas 提交前完全一致。失败的唯一一项是 transcripts_present（预期内：bundle 由主代理在提交前打包）。
- **dossier.json**：873,580 字节（上限 1.5 MiB），由 vendored 的 buildDossier 写出。

## 审查中发现并修掉的三个问题

1. **Circle Gateway（Cross Chain Bridge）在板子第 18 位**：桥产品、母公司代币已交易，不该是“新发币”候选。修：排除规则改为任何类别名含 Bridge 都排除。板子 198→197 行。
2. **详情页重算与 board 不一致**（$622.8M vs $622.9M）：board 行里的三个乘数被 round 到 4 位小数，页面用舍入后的数重算会差一点。修：乘数在 board.json 与 data.js 里保持全精度，页面显示时再格式化。现在页面写明“重算为 $622.9M，与 board.json 相同”。
3. **CDP 与 Payments 的 farm 动作套了通用模板**（“给 USDD 存 USDC”、“给闪电网络存 USDC”）：修：CDP 改为存抵押品、铸稳定币；Payments 改为开钱包、做小额支付。model.ts 与 app.js 两处同步改，抽查验证仍逐字一致。

## 按评委 5 条标准的自查

1. **能用、覆盖 watchlist、无币协议按 stated implied value 排名、截图与代码一致**：197 行、40/40 覆盖、排名即隐含价值排序、4 张实拍截图与最终代码一致、页面重算核对通过。
2. **价值模型从快照数字推导、不硬编码名字、区分已发币与未发币**：倍数是快照里已发币协议的中位数，增长/年龄/链数全是快照字段；代码中无协议名；已发币的 24 个另列一页，不进排名。
3. **Farm 计划具体、带成本和时间**：7 步/行，按类别、链、TVL、年龄定制，每步标成本与时间，gas 按链定价。
4. **仪表盘可排序可筛选、一目了然、有每个协议的详情页**：6 列可排序、搜索+类别+链+仅 watchlist 筛选、前 5 聚光灯、事实卡片、每个协议有详情页。
5. **设计感、配色统一**：深蓝底 + 绿/青强调色、雷达扫过动画的 logo、统一的卡片与 pill 样式；手机版无溢出。

## 争第一的强项与弱项

**强项**

- 板子不是 watchlist 的复读：198→197 行的取舍有据可查（桥产品排除的理由写在模型页和 README 里），且把 watchlist 之外的头部候选（Sentora Curator、Polymarket International）排了进来——这是“watchlist 是地板不是天花板”这句话的直接兑现，别家只抄 watchlist 的 40 个会丢掉第 2 名。
- 模型可审计：倍数表、公式、排除规则全在页面上，详情页现场重算并与 board.json 核对——评委不需要相信数字，可以自己验算。
- Farm 计划是真能用的：类别动作、资金分档、gas 定价、持有天数都随协议变化，不是同一套话贴 197 遍。

**弱项**

- **USDD 排第 5**：快照说它无币（mcap/gecko/symbol 全空）且它在 watchlist 上，所以按规则它就是第 5；但懂行的人知道 USDD 稳定币本身在交易。这点规则站得住脚（watchlist 自己把它放进去了），但如果评委凭常识质疑，会是一个扣分点。没有在不破坏规则一致性的前提下排除它的好办法——排除它等于自创一条“稳定币不算”的规则，快照里并没有这条。
- **数据是 2026-11-14 的冻结快照**：这是比赛的设定，所有参赛者一样；但“雷达”这个词本身暗示实时，作品只能在页脚和 README 里说清数据来源与日期，不能假装实时。
- **截图 4 张里没有 Live 页**：Live 页是倍数的来源，重要性不如模型页；若评委想看 Live 页的样子，只能从代码里读。4 张已是上限内的合理选择（板子、详情、筛选、模型是最能证明四条标准的组合）。
