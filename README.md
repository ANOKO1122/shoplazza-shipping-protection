# Shipping Protection 安装

本仓库保存店匠购物车脚本、结账扩展和安装工具。按以下步骤为一个已适配的店铺安装。

## 1. 准备环境

需要 Node.js 20 或更新版本、Docker 和店匠商品、主题、结账扩展的读写权限。安装工具默认从运行中的 `support-system-support-bridge-1` 容器读取店铺凭据；也可通过进程环境变量 `SHOPLAZZA_ACCESS_TOKEN` 注入。不要把令牌写进仓库、命令参数或日志。

```sh
npm ci
npm test
```

## 2. 建立店铺配置

在 `stores/` 建立 `<店铺简称>.json`。可参考现有配置的字段结构，但必须换成目标店铺的真实 `store`、`shopId`、已发布的 `themeId`、独立的 `storageNamespace` 和购物车脚本文件名 `asset`。确认主题购物车、侧边抽屉和结账页已适配；不能只根据主题名称套用 `themeFamily`。

`hostnames` 字段保留以兼容后台配置校验，需包含该店的 `store`。新构建的购物车和结账组件不再使用域名名单决定是否运行；更换独立域名无需同步该字段。安装器仍通过 API 校验 `shopId`，前端保留 `enabled` 开关及每店的商品、变体配置。此行为在使用新版统一代码构建并发布后生效，已发布的旧脚本不会随源码修改自动更新。

新店配置先设置 `products: []`、`tiers: []`、`productId: ""`、`extensionId: ""`、`retiredProducts: []`、`enabled: false`。按目标店铺确认 `conflictingProductIds`；若原有同类组件仍在购物车或结账页运行，先关闭它。配置文件包含店铺和商品 ID，仓库推送到 GitHub 时应保持私有。

## 3. 创建商品并发布组件

在本仓库根目录运行，将 `your-store` 换成配置文件名，不带 `.json`：

```sh
STORE=your-store
node scripts/provision.mjs "$STORE"
```

`provision` 创建或复用两件保障商品并写回配置。低价商品的 300 个变体统一使用 SKU `SHIPPING-PROTECTION`；高价商品的 300 个变体统一使用 SKU `SHIPPING-PROTECTION-HIGH`。如果复用了已有商品，此时先在店匠后台将两件商品各自的 SKU 按此规则统一，包含原本为空的档位；只改 SKU，保留价格、规格和变体 ID。按商品与变体编辑，不要把 SKU 当作唯一定位条件。

确认 SKU 后继续：

```sh
node scripts/verify-skus.mjs "$STORE"
node scripts/install.mjs "$STORE" preflight
node scripts/install.mjs "$STORE" push
node scripts/install.mjs "$STORE" install
node scripts/verify-install.mjs "$STORE"
```

`verify-skus` 只读核对两件商品各 300 个档位，任一档位不符合对应商品的 SKU 时会报错；安装程序也会在发布前拦截。

`preflight` 核对店铺、币种、线上主题和价格规格。`push` 上传结账扩展版本供检查；`install` 上架保障商品、安装购物车脚本并发布结账扩展。安装时会检查主题文件是否被并发修改，并在 `.backups/<店铺简称>/` 保存主题备份。再次运行同一版本的 `install` 会复用现有商品与扩展版本。

## 4. 完成后台配置

1. 在折扣活动中排除两件 Shipping Protection 商品。特别检查按件数计算的活动；添加排除项时核对原有排除名单，避免覆盖。用相同普通商品分别测试保障开、关两种购物车，确认折扣和凑件提示不因保障商品变化。
2. 在智能推荐、相关商品、热销商品及第三方推荐规则中排除两件保障商品。检查首页、商品页、购物车和手机端。
3. 在售后系统注册该店铺的保障服务及两件商品 ID，并配置订单同步、审核和通知。此安装包只负责购物车与结账组件，不会自动完成售后系统接入。
4. 用桌面与手机分别检查加购、侧边抽屉、完整购物车和结账页；确认保障商品自动加入、取消后保持关闭、费用正确、脚本公开地址可加载。再运行一次 `node scripts/verify-install.mjs "$STORE"`。

注意：新建或上架保障商品可能触发智能专辑重新收录，需在上架后再次核对专辑归属及折扣范围。折扣接口不允许同时传入 `product_ids` 和 `collection_ids`；已有“排除商品专辑”的活动应把保障商品加入该排除专辑，保留原排除范围。

先区分商品级与订单级优惠码。订单级优惠可能拒绝 `selection: "exclude"`，不要为此擅自改变优惠类型；组件加入的保障行已携带 `_shoplazza_exclude_calculation: true`。需在结账页实际应用优惠码，确认普通商品正常优惠、保障行没有折扣，并保留验证记录。

专辑更新接口省略 `sort_order` 时可能将原排序改成 `manual`，而 `real_sales-desc`、`published_at-desc` 等后台排序值可能无法通过该接口写回。不要用普通专辑更新接口试探性移除智能专辑商品。调整智能筛选时，可通过 `products collections list --params '{"ids":["专辑ID"]}'` 读取完整 `match_rules`（单个 `get` 接口可能省略此字段），先备份原规则，再使用专门的智能规则接口追加排除条件，保留原规则分组和排序；大专辑使用异步接口，并以实际商品归属核对结果。

## Learn more 弹窗回归

`npm run test:browser` 使用 Playwright Chromium 验证桌面和手机弹窗，包括价格、焦点、背景关闭、启用及保持选择。首次运行可用 `npx playwright-core install chromium` 安装浏览器；也可通过 `CHROMIUM_PATH` 指向已有 Chromium 可执行文件。测试默认拦截横幅图片请求，离线也能运行；设置 `PROTECTION_HERO_PATH` 可在截图中使用实际横幅。

弹窗的 FAQ、隐私政策及图片由客户站点 `https://us-seel.com` 提供。发布组件前先确认 `/protection/help`、`/protection/privacy` 和 `/assets/protection-parcel-hero.webp` 均可公开访问。新增弹窗通过现有复选框事件启用保障，其他关闭操作均保留当前选择。仅运行目标店铺的安装命令即可进行单店发布。
