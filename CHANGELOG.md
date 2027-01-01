# Changelog

## [4.7.0](https://github.com/wellwelwel/poku/compare/v4.6.1...v4.7.0) (2027-01-01)


### Features

* **assert:** support snapshots ([#1169](https://github.com/wellwelwel/poku/issues/1169)) ([dde93da](https://github.com/wellwelwel/poku/commit/dde93da50c39565b839b86dcecaf2649e89f5614))
* **assert:** support snapshots in files of their own ([16477e7](https://github.com/wellwelwel/poku/commit/16477e741e0cd729512776f45e4fb5d4e99de2d2))


### Bug Fixes

* **assert:** ask for a permission of Deno only when Deno refuses ([61f5ab4](https://github.com/wellwelwel/poku/commit/61f5ab4c9f10b4cc8cc1c601e939050a06065071))
* **assert:** compare a path used again with what its file has by then ([eac4084](https://github.com/wellwelwel/poku/commit/eac408401acca31a3c3bdf60a38e9160685b5004))
* **assert:** keep nested `toJSON()` errors from hanging a failed assertion ([6c566a9](https://github.com/wellwelwel/poku/commit/6c566a94b881dd7b5b7b01e30b98d5f4d2514c6b))
* **assert:** keep the links and permissions of updated snapshots ([ea4d266](https://github.com/wellwelwel/poku/commit/ea4d266bdc5fc44f08c5216efdba16adaa169f31))
* **assert:** print values correctly in snapshots and comparisons ([#1172](https://github.com/wellwelwel/poku/issues/1172)) ([fc5ee7e](https://github.com/wellwelwel/poku/commit/fc5ee7ef8268b8093d4c1e372e4a846adbaa49a2))
* **assert:** refuse file snapshots outside the folder where Poku runs ([ddcc660](https://github.com/wellwelwel/poku/commit/ddcc66092caa94980bda59e09f89b55bd4a808ab))
* **assert:** write the snapshots of several workers when a test mocks `Math.random()` ([e0233ae](https://github.com/wellwelwel/poku/commit/e0233ae352725c748652006b61a98f949e396630))


### Performance Improvements

* **assert:** take the first snapshot of a test file faster on Node.js and Bun ([aa68f9f](https://github.com/wellwelwel/poku/commit/aa68f9f44a700c9fd703f6914cd12209266b13e9))

## [4.6.1](https://github.com/wellwelwel/poku/compare/v4.6.0...v4.6.1) (2026-12-30)


### Bug Fixes

* **assert:** show why a `node:assert` assertion fails ([d226bb3](https://github.com/wellwelwel/poku/commit/d226bb3e6b243eee5f561c4ee27e9e4023b99a7a))
* **assert:** skip native identity diffs for values handled by serializers ([#1170](https://github.com/wellwelwel/poku/issues/1170)) ([de25dc7](https://github.com/wellwelwel/poku/commit/de25dc7d73972164813eb4df7249085ec13d3ac4))
* **assert:** stop hiding assertion errors that Poku did not show ([#1167](https://github.com/wellwelwel/poku/issues/1167)) ([d226bb3](https://github.com/wellwelwel/poku/commit/d226bb3e6b243eee5f561c4ee27e9e4023b99a7a))

## [4.6.0](https://github.com/wellwelwel/poku/compare/v4.5.0...v4.6.0) (2026-12-28)


### Features

* expose isolated assertion capture for plugins ([#1148](https://github.com/wellwelwel/poku/issues/1148)) ([d8992b5](https://github.com/wellwelwel/poku/commit/d8992b542ad83be530811baabbce195fa0ecc29b))
* expose opt-in value serializers for plugins ([#1147](https://github.com/wellwelwel/poku/issues/1147)) ([1572aa5](https://github.com/wellwelwel/poku/commit/1572aa523800ddb637a91bd0b2e51f141a3829a2))


### Bug Fixes

* **isolation:** keep nested runs from hiding failures ([#1158](https://github.com/wellwelwel/poku/issues/1158)) ([eda1e90](https://github.com/wellwelwel/poku/commit/eda1e90a6f23c17cc9268309868d7256f6b1a418))
* **isolation:** keep tests without await from hiding failures ([#1160](https://github.com/wellwelwel/poku/issues/1160)) ([46351f3](https://github.com/wellwelwel/poku/commit/46351f3ed1adf178b8f8fd12e077a2e183ac3939))
* **isolation:** send assertion events to configured reporter ([#1153](https://github.com/wellwelwel/poku/issues/1153)) ([18f70b3](https://github.com/wellwelwel/poku/commit/18f70b320bcd14386c3d4d9bec5dde4c4b244360))
* keep processes from hanging when their output is closed ([#1159](https://github.com/wellwelwel/poku/issues/1159)) ([249fe27](https://github.com/wellwelwel/poku/commit/249fe27075818367ca0e1970893c1a4e2498276f))
* **plugins:** keep failures inside assertion captures ([#1155](https://github.com/wellwelwel/poku/issues/1155)) ([493dceb](https://github.com/wellwelwel/poku/commit/493dceb726b050b5b0ac8557d36b3d73b1bbfc86))
* preserve scoped test lifecycles and in-process failures ([#1145](https://github.com/wellwelwel/poku/issues/1145)) ([8b129df](https://github.com/wellwelwel/poku/commit/8b129df3697045d5e49faa65507e72b9d9244d8d))
* **retry:** keep overlapping retries from hiding failures ([#1156](https://github.com/wellwelwel/poku/issues/1156)) ([c7c4a33](https://github.com/wellwelwel/poku/commit/c7c4a337d0467d6dd772abe8b2ebb3e5b4994feb))
* **retry:** recover failing suites and nested retries ([#1161](https://github.com/wellwelwel/poku/issues/1161)) ([4012541](https://github.com/wellwelwel/poku/commit/4012541738363b8d754532921ae81c3869d8732f))


### Performance Improvements

* keep tests from paying for hooks they do not use ([#1162](https://github.com/wellwelwel/poku/issues/1162)) ([30aee2d](https://github.com/wellwelwel/poku/commit/30aee2d3b61bb4c389f1d9fe742c2b396e0c262f))

## [4.5.0](https://github.com/wellwelwel/poku/compare/v4.4.0...v4.5.0) (2026-06-10)


### Features

* **serializer:** support for advanced assertion types output ([#1136](https://github.com/wellwelwel/poku/issues/1136)) ([ad8bc5d](https://github.com/wellwelwel/poku/commit/ad8bc5d47ddc50669c13fa6901a4aae60e143bf6))


### Bug Fixes

* remove redundant path sanitize ([#1141](https://github.com/wellwelwel/poku/issues/1141)) ([b5c42e4](https://github.com/wellwelwel/poku/commit/b5c42e4fe8451337ba5985480677fae8e4cf8aab))
* remove redundant sanitize ([b5c42e4](https://github.com/wellwelwel/poku/commit/b5c42e4fe8451337ba5985480677fae8e4cf8aab))

## [4.4.0](https://github.com/wellwelwel/poku/compare/v4.3.2...v4.4.0) (2026-06-08)


### Features

* retry block ([#1127](https://github.com/wellwelwel/poku/issues/1127)) ([2648bb0](https://github.com/wellwelwel/poku/commit/2648bb0341ebfed597cd845826c258b32ddfffdd))


### Bug Fixes

* **retry:** ensure all errors are reported ([#1131](https://github.com/wellwelwel/poku/issues/1131)) ([4677bff](https://github.com/wellwelwel/poku/commit/4677bff7cd237280156269efea02983ef13e090f))

## [4.3.2](https://github.com/wellwelwel/poku/compare/v4.3.1...v4.3.2) (2026-05-22)


### Bug Fixes

* clear reporter state between consecutive runs ([#1112](https://github.com/wellwelwel/poku/issues/1112)) ([1dfeb8f](https://github.com/wellwelwel/poku/commit/1dfeb8fcb283a3ee055dd8d54c706631b3857968))
* **env:** preserve existing environment variables ([#1117](https://github.com/wellwelwel/poku/issues/1117)) ([3f54d96](https://github.com/wellwelwel/poku/commit/3f54d962f845f68faae9088dbc21abff7d71644c))
* improve `.only` logic to detect false positives ([#1114](https://github.com/wellwelwel/poku/issues/1114)) ([200c689](https://github.com/wellwelwel/poku/commit/200c6899bd981438c96cd8c8af0ee60f5dc4e990))
* resolve ESM masquerading conflict ([#1119](https://github.com/wellwelwel/poku/issues/1119)) ([8db5188](https://github.com/wellwelwel/poku/commit/8db51884ffa21a4ff072817579951db4a199eb09))
* resolve TDZ circular dependencies ([#1109](https://github.com/wellwelwel/poku/issues/1109)) ([592a1ca](https://github.com/wellwelwel/poku/commit/592a1ca530c96af9cd9591306f750c774b2d4240))
* share indentation state across dual bundle ([#1121](https://github.com/wellwelwel/poku/issues/1121)) ([6c8c178](https://github.com/wellwelwel/poku/commit/6c8c178c885dbf9c3c5f0e58af2d0993aee4bb15))
* **watch:** avoid missing change events during directory rescans ([#1118](https://github.com/wellwelwel/poku/issues/1118)) ([a874712](https://github.com/wellwelwel/poku/commit/a874712578f7803d1f37a4acbd3557a70f9a218c))


### Performance Improvements

* export both CommonJS and ES Modules ([#1111](https://github.com/wellwelwel/poku/issues/1111)) ([d448b1f](https://github.com/wellwelwel/poku/commit/d448b1f75949fdacd18bf7fec33099199ea90bdf))
* improve lazy imports ([#1120](https://github.com/wellwelwel/poku/issues/1120)) ([361e31e](https://github.com/wellwelwel/poku/commit/361e31e7d7fbc63bdd76e5b7ca520374ad46ea77))

## [4.3.1](https://github.com/wellwelwel/poku/compare/v4.3.0...v4.3.1) (2026-05-11)


### Bug Fixes

* improve JSONC parser ([#1104](https://github.com/wellwelwel/poku/issues/1104)) ([cf096c2](https://github.com/wellwelwel/poku/commit/cf096c2b9e0d512fd236647bc23cbee0e5191355))
* include template literal paths in watch mode dependency mapping ([#1098](https://github.com/wellwelwel/poku/issues/1098)) ([bb9d437](https://github.com/wellwelwel/poku/commit/bb9d437f88695c2a4c26d14e993bf8e75ab12a0c))
* log warnings for malformed config files instead of silently swallowing errors ([#1099](https://github.com/wellwelwel/poku/issues/1099)) ([e84e648](https://github.com/wellwelwel/poku/commit/e84e648d22e11d161646663a326586b37dcf4210))
* remove dead portBackup variable that prevented port cleanup on SIGINT ([#1091](https://github.com/wellwelwel/poku/issues/1091)) ([d3ede92](https://github.com/wellwelwel/poku/commit/d3ede9237c1b8c8763425984e622f00a8e70aea4))

## [4.3.0](https://github.com/wellwelwel/poku/compare/v4.2.1...v4.3.0) (2026-04-19)


### Features

* **plugins:** generic per-test scope hooks in `it` and `test` ([#1082](https://github.com/wellwelwel/poku/issues/1082)) ([7b82ad1](https://github.com/wellwelwel/poku/commit/7b82ad1dba8c5fb768f55f3ee8159f88904c322f))
* support `--coverage` flag ([#1081](https://github.com/wellwelwel/poku/issues/1081)) ([24d7783](https://github.com/wellwelwel/poku/commit/24d7783dd6b7d1433cc801fb4173e5b12635802d))

## [4.2.1](https://github.com/wellwelwel/poku/compare/v4.2.0...v4.2.1) (2026-04-07)


### Bug Fixes

* **deno:** ensure process exits in TTY terminals ([#1077](https://github.com/wellwelwel/poku/issues/1077)) ([dc90ba6](https://github.com/wellwelwel/poku/commit/dc90ba6f091ca5b5326b0ea4590a3398aeb6de6b))


### Performance Improvements

* hoist error handlers ([#1079](https://github.com/wellwelwel/poku/issues/1079)) ([9e04329](https://github.com/wellwelwel/poku/commit/9e04329bec546f69acc4c800019727cf6b0209c0))

## [4.2.0](https://github.com/wellwelwel/poku/compare/v4.1.0...v4.2.0) (2026-03-31)


### Features

* filter and skip tests by title pattern ([#1067](https://github.com/wellwelwel/poku/issues/1067)) ([1d1e52e](https://github.com/wellwelwel/poku/commit/1d1e52e9c9a216e9c764e9180d2f6deb6736b3e6))
* support test isolation modes ([#1066](https://github.com/wellwelwel/poku/issues/1066)) ([6e72129](https://github.com/wellwelwel/poku/commit/6e72129229cc405c6cff93dcdf00503bb17dff19))


### Bug Fixes

* fix teardown order ([#1069](https://github.com/wellwelwel/poku/issues/1069)) ([cd59677](https://github.com/wellwelwel/poku/commit/cd596776b8a58e71ee48d23c1f45c67cdcae3f2d))


### Performance Improvements

* improve runtime efficiency ([#1061](https://github.com/wellwelwel/poku/issues/1061)) ([5e61d02](https://github.com/wellwelwel/poku/commit/5e61d0219d4f97c5d98b5fd2bb034dc64f35902e))

## [4.1.0](https://github.com/wellwelwel/poku/compare/v4.0.0...v4.1.0) (2026-03-11)


### Features

* custom file discovery for plugins ([#1059](https://github.com/wellwelwel/poku/issues/1059)) ([2bac677](https://github.com/wellwelwel/poku/commit/2bac67746b6b18cfb0d3f908f146d538110d8647))
* improve plugin API ([#1058](https://github.com/wellwelwel/poku/issues/1058)) ([76cf2c4](https://github.com/wellwelwel/poku/commit/76cf2c4b6aebfcfacddf1acf00c2743f5aa42008))


### Bug Fixes

* ensure `sequential` option in config files ([#1055](https://github.com/wellwelwel/poku/issues/1055)) ([9bfbf27](https://github.com/wellwelwel/poku/commit/9bfbf272542c8cfed8fd3f8b5370ad6e50664f81))
* make `name` optional for plugins ([#1057](https://github.com/wellwelwel/poku/issues/1057)) ([90d4ddc](https://github.com/wellwelwel/poku/commit/90d4ddc14f8bbaa1825ab960ac6aa5bf9f631ce5))

## [4.0.0](https://github.com/wellwelwel/poku/compare/v3.0.2...v4.0.0) (2026-03-05)


### ⚠ BREAKING CHANGES

* remove `verbose` reporter ([#1049](https://github.com/wellwelwel/poku/issues/1049))
* drop support for Deno v1 ([#1046](https://github.com/wellwelwel/poku/issues/1046))
* support JavaScript and TypeScript files for configurations ([#1042](https://github.com/wellwelwel/poku/issues/1042))
* migrate Docker functionality to a dedicated package ([#1027](https://github.com/wellwelwel/poku/issues/1027))
* drop support for Node.js v14 ([#1005](https://github.com/wellwelwel/poku/issues/1005))

### Features

* add dynamic indentation for nested `describe`, `it`, and `test` ([#1039](https://github.com/wellwelwel/poku/issues/1039)) ([c443b1b](https://github.com/wellwelwel/poku/commit/c443b1b8117e89933ea19dea0642781125c1e0f4))
* add support for timeout ([#1045](https://github.com/wellwelwel/poku/issues/1045)) ([78b2480](https://github.com/wellwelwel/poku/commit/78b24807f47a28e92420fda100ba3cb9b12d2a83))
* support external plugins ([#1052](https://github.com/wellwelwel/poku/issues/1052)) ([68e7148](https://github.com/wellwelwel/poku/commit/68e714824caee40cedf4b8fa92a036b0bfcf86f6))
* support JavaScript and TypeScript files for configurations ([#1042](https://github.com/wellwelwel/poku/issues/1042)) ([b47338c](https://github.com/wellwelwel/poku/commit/b47338c1129cb2eb454848dfc78043b9726e698e))
* support shared resources between isolated processes ([#1008](https://github.com/wellwelwel/poku/issues/1008)) ([60ff5ce](https://github.com/wellwelwel/poku/commit/60ff5ce22358207e1dd0c6701c282bcc7a9d11e5))


### Bug Fixes

* adapt to the breaking change in Deno v2.6.6 ([24dfb51](https://github.com/wellwelwel/poku/commit/24dfb51d9bbd2f2bebfa400aa8cfef876dafa464))
* defer execution of shared resource cleanup to after all tests complete ([#1013](https://github.com/wellwelwel/poku/issues/1013)) ([a7d925b](https://github.com/wellwelwel/poku/commit/a7d925b0ab4db074f3f585a06e40f031959615f2))
* doesn't interrupt the next `test`, `it` or `describe` on failure ([#1034](https://github.com/wellwelwel/poku/issues/1034)) ([7516449](https://github.com/wellwelwel/poku/commit/75164492331443493b7fa05aa5ca3ba48adc12c1))
* ensure all logs for `focus` and `compact` reporters ([#1050](https://github.com/wellwelwel/poku/issues/1050)) ([f5faaad](https://github.com/wellwelwel/poku/commit/f5faaadcf7ada114e4e133a7d4fd0c2e8e07c779))
* handle uncaught exceptions and unhandled rejections in `describe`, `it` and `test` methods ([#1035](https://github.com/wellwelwel/poku/issues/1035)) ([c425028](https://github.com/wellwelwel/poku/commit/c425028c24ea897f8e54d4f3a01bc04ec6db5c1a))
* improve `tsx` handling ([#1020](https://github.com/wellwelwel/poku/issues/1020)) ([ed0d601](https://github.com/wellwelwel/poku/commit/ed0d6014bcb2f0f6340a72c80db15d5600e8ee83))
* **shared resources:** improve serialization and Windows support ([#1021](https://github.com/wellwelwel/poku/issues/1021)) ([ffab456](https://github.com/wellwelwel/poku/commit/ffab456256ebbac32fbc33d0f076d9ffd076b729))
* temp adapt to the breaking change in Deno v2.6.6 ([#1040](https://github.com/wellwelwel/poku/issues/1040)) ([24dfb51](https://github.com/wellwelwel/poku/commit/24dfb51d9bbd2f2bebfa400aa8cfef876dafa464))


### Performance Improvements

* improve V8 optimizations ([#1048](https://github.com/wellwelwel/poku/issues/1048)) ([6882bb0](https://github.com/wellwelwel/poku/commit/6882bb048172bfede65871ca3634528516bb8dcc))


### Miscellaneous Chores

* drop support for Deno v1 ([#1046](https://github.com/wellwelwel/poku/issues/1046)) ([4347a70](https://github.com/wellwelwel/poku/commit/4347a7036bfcba976ee551435bc2f00f198957b9))
* drop support for Node.js v14 ([#1005](https://github.com/wellwelwel/poku/issues/1005)) ([4b9d2ac](https://github.com/wellwelwel/poku/commit/4b9d2ac26f782741a19c4d86c190b8121fc90dc6))
* migrate Docker functionality to a dedicated package ([#1027](https://github.com/wellwelwel/poku/issues/1027)) ([86e2832](https://github.com/wellwelwel/poku/commit/86e2832e08313d89f133d54ceae8a151aa488c2e))
* remove `verbose` reporter ([#1049](https://github.com/wellwelwel/poku/issues/1049)) ([a145656](https://github.com/wellwelwel/poku/commit/a14565636a61da1162aa38f7a6d5a6c8e13817b3))

## [3.0.2](https://github.com/wellwelwel/poku/compare/v3.0.1...v3.0.2) (2025-03-19)


### Bug Fixes

* ensure concurrency for multiple inputs ([#973](https://github.com/wellwelwel/poku/issues/973)) ([3902d1c](https://github.com/wellwelwel/poku/commit/3902d1c08f5efb4ee9bc669f56500470fc418f17))

## [3.0.1](https://github.com/wellwelwel/poku/compare/v3.0.0...v3.0.1) (2025-02-05)


### Bug Fixes

* ensure sequential runs respect the previous test's end ([#940](https://github.com/wellwelwel/poku/issues/940)) ([d486f01](https://github.com/wellwelwel/poku/commit/d486f0199111660c223f028918a4c9437b173e09))

## [3.0.0](https://github.com/wellwelwel/poku/compare/v3.0.0-rc.1...v3.0.0) (2025-01-24)


### Features

* introduce custom reporters (`poku`, `dot`, `compact`, `focus`, `verbose`, and `classic`) ([#921](https://github.com/wellwelwel/poku/issues/921)) ([b1feeac](https://github.com/wellwelwel/poku/commit/b1feeac327c306bb7febefd422e688de05b963cd))


### Miscellaneous Chores

* release 3.0.0 ([4be371d](https://github.com/wellwelwel/poku/commit/4be371da5d54f10158d55b5589f5bd4e7a970e1a))

## [3.0.0-rc.1](https://github.com/wellwelwel/poku/compare/v3.0.0-rc.0...v3.0.0-rc.1) (2024-12-23)


### Features

* add stable `only` modifier to `describe`, `it` and `test` methods ([#901](https://github.com/wellwelwel/poku/issues/901)) ([d6b6241](https://github.com/wellwelwel/poku/commit/d6b624196e787235b702a280d04f4481cd395aab))
* stable enforce values validation ([#905](https://github.com/wellwelwel/poku/issues/905)) ([3823848](https://github.com/wellwelwel/poku/commit/3823848669c312f7814fd5b3d7ceb63ab0d032e0))


### Performance Improvements

* improve global cache ([#907](https://github.com/wellwelwel/poku/issues/907)) ([7c01898](https://github.com/wellwelwel/poku/commit/7c01898247a43fb84a2e24bfe078808fe2d780c7))


### Miscellaneous Chores

* release 3.0.0-rc.1 ([91305a7](https://github.com/wellwelwel/poku/commit/91305a7ca3fd3e66014c477e995a6dc3a4f33626))

## [3.0.0-rc.0](https://github.com/wellwelwel/poku/compare/v2.7.1...v3.0.0-rc.0) (2024-12-11)


### ⚠ BREAKING CHANGES

* drop support for Node.js v12 ([#896](https://github.com/wellwelwel/poku/issues/896))
* drop `platform` option ([#894](https://github.com/wellwelwel/poku/issues/894))
* remove `allow-hrtime` by default for Deno ([#892](https://github.com/wellwelwel/poku/issues/892))
* drop `parallel` in favor of `sequential` option ([#888](https://github.com/wellwelwel/poku/issues/888))
* drop support for `Node.js` v8 and v10 ([#885](https://github.com/wellwelwel/poku/issues/885))
* drop kebab case support ([#883](https://github.com/wellwelwel/poku/issues/883))
* drop `include` CLI flag ([#877](https://github.com/wellwelwel/poku/issues/877))

### Performance Improvements

* use queue instead of groups for parallel tests ([#886](https://github.com/wellwelwel/poku/issues/886)) ([96b8707](https://github.com/wellwelwel/poku/commit/96b87071f7ea61c0e37bf6c2d64e1bf594a8eb3a))


### Miscellaneous Chores

* drop `include` CLI flag ([#877](https://github.com/wellwelwel/poku/issues/877)) ([237de89](https://github.com/wellwelwel/poku/commit/237de89ab7345a20fb0f8f40237535922015e9a3))
* drop `parallel` in favor of `sequential` option ([#888](https://github.com/wellwelwel/poku/issues/888)) ([fc2c72d](https://github.com/wellwelwel/poku/commit/fc2c72de249dbb9bdd5c0bbe158ad1ef65f0635c))
* drop `platform` option ([#894](https://github.com/wellwelwel/poku/issues/894)) ([7e07f16](https://github.com/wellwelwel/poku/commit/7e07f16ec56a968a7996f7216cb40228f3fe3c92))
* drop kebab case support ([#883](https://github.com/wellwelwel/poku/issues/883)) ([9e36dc5](https://github.com/wellwelwel/poku/commit/9e36dc505b8fac60064fddcae756d8920e9323a7))
* drop support for `Node.js` v8 and v10 ([#885](https://github.com/wellwelwel/poku/issues/885)) ([94a277b](https://github.com/wellwelwel/poku/commit/94a277b017fedfaad8ab86d83537035c8e807e04))
* drop support for Node.js v12 ([#896](https://github.com/wellwelwel/poku/issues/896)) ([edb1600](https://github.com/wellwelwel/poku/commit/edb1600cdef58e34389885760238a01b82eb0e8e))
* release 3.0.0-rc.0 ([3e03b5b](https://github.com/wellwelwel/poku/commit/3e03b5b9e958003b1fb7ed8b2b60b18be9a7b726))
* remove `allow-hrtime` by default for Deno ([#892](https://github.com/wellwelwel/poku/issues/892)) ([7b748a4](https://github.com/wellwelwel/poku/commit/7b748a4941638b1af080d170b11c20510abeb191))

## [2.7.1](https://github.com/wellwelwel/poku/compare/v2.7.0...v2.7.1) (2024-10-27)


### Bug Fixes

* prevent invalid column size count ([#830](https://github.com/wellwelwel/poku/issues/830)) ([2d00338](https://github.com/wellwelwel/poku/commit/2d00338810f25cc5fd7fa1bdea3ff4983cb54ac1))

## [2.7.0](https://github.com/wellwelwel/poku/compare/v2.6.2...v2.7.0) (2024-09-17)


### Features

* add `--help` command line option ([#765](https://github.com/wellwelwel/poku/issues/765)) ([bcde009](https://github.com/wellwelwel/poku/commit/bcde009e6a65f60c0e6c62fb8ed581a1c2c1f30f))
* add `only` modifier to `describe`, `it` and `test` methods ([#767](https://github.com/wellwelwel/poku/issues/767)) ([7658609](https://github.com/wellwelwel/poku/commit/76586095293da726ec664e1120f5395dc0390087))
* **strict:** use standard `assert` for Node.js legacy versions ([#761](https://github.com/wellwelwel/poku/issues/761)) ([d4b7b64](https://github.com/wellwelwel/poku/commit/d4b7b642207328cc7ead917cde3c3b5534988564))


### Bug Fixes

* **deno:** ensure `--denoCjs` respect the current Poku version ([#771](https://github.com/wellwelwel/poku/issues/771)) ([9ead4bc](https://github.com/wellwelwel/poku/commit/9ead4bc9ffdf96e23d024b9e411761a6e6f10fd0))

## [2.6.2](https://github.com/wellwelwel/poku/compare/v2.6.1...v2.6.2) (2024-09-10)


### Bug Fixes

* fix typings of `skip` modifier ([#754](https://github.com/wellwelwel/poku/issues/754)) ([d9851de](https://github.com/wellwelwel/poku/commit/d9851deff60b0369cbeb592b6d3b1001cb2381f3))
* fix typings of `todo` modifier ([#756](https://github.com/wellwelwel/poku/issues/756)) ([3ed7e77](https://github.com/wellwelwel/poku/commit/3ed7e77b36a232a56f8111575cdb5395c756cbc6))

## [2.6.1](https://github.com/wellwelwel/poku/compare/v2.6.0...v2.6.1) (2024-09-09)


### Bug Fixes

* allow all combinations of `describe`, `it` and `test` to `skip` modifier ([#746](https://github.com/wellwelwel/poku/issues/746)) ([c53f3e3](https://github.com/wellwelwel/poku/commit/c53f3e3304bde40f1e85212b92d4e1209f47d10f))
* **canary:** show correct version ([#750](https://github.com/wellwelwel/poku/issues/750)) ([6e8a583](https://github.com/wellwelwel/poku/commit/6e8a583a58ea8e555f236e81b90a0e0926768244))

## [2.6.0](https://github.com/wellwelwel/poku/compare/v2.5.0...v2.6.0) (2024-09-05)


### Features

* add `skip` modifier to `describe`, `it` and `test` methods ([#735](https://github.com/wellwelwel/poku/issues/735)) ([b756605](https://github.com/wellwelwel/poku/commit/b756605142ec2a1a22d5fe46d2f62aade2812d51))


### Bug Fixes

* improve counter output when using `skip` and `todo` ([#739](https://github.com/wellwelwel/poku/issues/739)) ([f5ac8b7](https://github.com/wellwelwel/poku/commit/f5ac8b71a2099df229cb343678a4b56c0462132e))

## [2.5.0](https://github.com/wellwelwel/poku/compare/v2.4.4...v2.5.0) (2024-08-20)


### Features

* **cli:** enforce flags validation ([#699](https://github.com/wellwelwel/poku/issues/699)) ([4477de1](https://github.com/wellwelwel/poku/commit/4477de1d8f08695485ca9b3567124780a7d9bb15))
* **cli:** support camelCase flags (deprecate kebab-case flags) ([#688](https://github.com/wellwelwel/poku/issues/688)) ([203fb45](https://github.com/wellwelwel/poku/commit/203fb451905ddfa5210a916c460ee47802a55852))


### Bug Fixes

* **waitForPort:** ensure process exit after Bun `v1.1.23` ([#689](https://github.com/wellwelwel/poku/issues/689)) ([85b6b3b](https://github.com/wellwelwel/poku/commit/85b6b3bef2a09ae761feeea1846249fc996aa262))

## [2.4.4](https://github.com/wellwelwel/poku/compare/v2.4.3...v2.4.4) (2024-08-14)


### Bug Fixes

* make output less verbose ([#668](https://github.com/wellwelwel/poku/issues/668)) ([9623aee](https://github.com/wellwelwel/poku/commit/9623aee9bdb5e332322c7c3eb804b74abce93287))
* propagate exit code when a failure occurs with `--fail-fast` ([#682](https://github.com/wellwelwel/poku/issues/682)) ([418a6e5](https://github.com/wellwelwel/poku/commit/418a6e5a8bd5acfd3b51d03a7081b39efb806f17))

## [2.4.3](https://github.com/wellwelwel/poku/compare/v2.4.2...v2.4.3) (2024-08-08)


### Bug Fixes

* **Deno:** fix `process` interoperability after `v2.4.2` ([#664](https://github.com/wellwelwel/poku/issues/664)) ([0eb5b9f](https://github.com/wellwelwel/poku/commit/0eb5b9fcb89ccb95e4c3269fc83bd7caee4c6774))

## [2.4.2](https://github.com/wellwelwel/poku/compare/v2.4.1...v2.4.2) (2024-08-08)


### Bug Fixes

* prevent premature exit after an assertion failure ([#662](https://github.com/wellwelwel/poku/issues/662)) ([32161bb](https://github.com/wellwelwel/poku/commit/32161bb51da9b3e43394a54529b70cd1b45b9f58))
* prevent premature exit of test suite ([46d068a](https://github.com/wellwelwel/poku/commit/46d068a07358e98946573216af7b8f66dd38c305))
* prevent premature exit of test suites ([#660](https://github.com/wellwelwel/poku/issues/660)) ([46d068a](https://github.com/wellwelwel/poku/commit/46d068a07358e98946573216af7b8f66dd38c305))

## [2.4.1](https://github.com/wellwelwel/poku/compare/v2.4.0...v2.4.1) (2024-08-06)


### Bug Fixes

* sort list of the file paths emitted by `--list-files` ([#657](https://github.com/wellwelwel/poku/issues/657)) ([2b0528a](https://github.com/wellwelwel/poku/commit/2b0528a773bb252faf2884c942f599d97a015109))

## [2.4.0](https://github.com/wellwelwel/poku/compare/v2.3.0...v2.4.0) (2024-08-03)


### Features

* add `--list-files` command line option ([#645](https://github.com/wellwelwel/poku/issues/645)) ([49f6291](https://github.com/wellwelwel/poku/commit/49f62919efab319a8aaeca1f240d64cf85c2e1b6))
* add `--version` command line option ([#643](https://github.com/wellwelwel/poku/issues/643)) ([7051913](https://github.com/wellwelwel/poku/commit/7051913abb40c0fa4b53832d5395b32777784a8b))
* allow multiple args and types to `log` helper ([#646](https://github.com/wellwelwel/poku/issues/646)) ([8f2b6c4](https://github.com/wellwelwel/poku/commit/8f2b6c40325eb7274b902e92f64039d59d83fbf7))

## [2.3.0](https://github.com/wellwelwel/poku/compare/v2.2.4...v2.3.0) (2024-08-01)


### Features

* add `.todo` helper for `describe`, `it`, and `test` ([#633](https://github.com/wellwelwel/poku/issues/633)) ([526112c](https://github.com/wellwelwel/poku/commit/526112c26fa028895487004101dc66f0fd72837e))


### Performance Improvements

* improve concurrency defaults (inspired by Jest definitions) ([#637](https://github.com/wellwelwel/poku/issues/637)) ([ab01530](https://github.com/wellwelwel/poku/commit/ab01530df977afac0ca737a32db8edfa44568f7f))

## [2.2.4](https://github.com/wellwelwel/poku/compare/v2.2.3...v2.2.4) (2024-07-27)


### Bug Fixes

* always use half of available parallelism ([#611](https://github.com/wellwelwel/poku/issues/611)) ([4c3f289](https://github.com/wellwelwel/poku/commit/4c3f289c1977b05e6d8e784a804b9f5319c3ec2d))
* **cli:** ensure `filter` and `exclude` when expanding glob from shell ([de9d817](https://github.com/wellwelwel/poku/commit/de9d8171a181f9bd6dc0806321a7f1a029b1fd0b))
* **output:** always list files at the end of a test run ([#616](https://github.com/wellwelwel/poku/issues/616)) ([bd47ed4](https://github.com/wellwelwel/poku/commit/bd47ed432bf71c0004bd6445bbf547eeecd1e97a))

## [2.2.3](https://github.com/wellwelwel/poku/compare/v2.2.2...v2.2.3) (2024-07-26)


### Bug Fixes

* prevent 100% CPU usage in large-scale test suites ([#606](https://github.com/wellwelwel/poku/issues/606)) ([382631b](https://github.com/wellwelwel/poku/commit/382631b13b37bf467d202b502ec54dacd51e32db))

## [2.2.2](https://github.com/wellwelwel/poku/compare/v2.2.1...v2.2.2) (2024-07-25)


### Bug Fixes

* ensure `afterEach` execution after a test failure ([#598](https://github.com/wellwelwel/poku/issues/598)) ([e6654c4](https://github.com/wellwelwel/poku/commit/e6654c410eaf2e7a564c58dfe8766fe3f6859e20))
* **Windows:** ensure configuration file loading (`js` and `cjs`) ([#602](https://github.com/wellwelwel/poku/issues/602)) ([2d53660](https://github.com/wellwelwel/poku/commit/2d53660244582407e6e8cdb1329057ef91d9535c))

## [2.2.1](https://github.com/wellwelwel/poku/compare/v2.2.0...v2.2.1) (2024-07-24)


### Bug Fixes

* async execution order for `each` helper API ([#588](https://github.com/wellwelwel/poku/issues/588)) ([fb92892](https://github.com/wellwelwel/poku/commit/fb92892b6a9075568ecc3605fbcd50e36fee5653))

## [2.2.0](https://github.com/wellwelwel/poku/compare/v2.1.0...v2.2.0) (2024-07-22)


### Features

* support for short and alternative flags ([#568](https://github.com/wellwelwel/poku/issues/568)) ([ee1800f](https://github.com/wellwelwel/poku/commit/ee1800f8f177937cc2f3ddc12ad15c43eda1c26f))


### Bug Fixes

* typings of `it()` and `test()` helpers ([#582](https://github.com/wellwelwel/poku/issues/582)) ([babd214](https://github.com/wellwelwel/poku/commit/babd21475b663fb66bc512a21a1b38d79c278f69))

## [2.1.0](https://github.com/wellwelwel/poku/compare/v2.0.0...v2.1.0) (2024-07-20)


### Features

* **cli:** support for multiple paths in any position ([#562](https://github.com/wellwelwel/poku/issues/562)) ([5ff880b](https://github.com/wellwelwel/poku/commit/5ff880b0014e4ec62d5a1660079fc7f8a4172e2a))
* support for config files (`js` and `cjs`) ([#560](https://github.com/wellwelwel/poku/issues/560)) ([368f396](https://github.com/wellwelwel/poku/commit/368f3965bf5482d940b9ab2220c92e8b3b15e754))
* support for config files (`json` and `jsonc`) ([#557](https://github.com/wellwelwel/poku/issues/557)) ([e954336](https://github.com/wellwelwel/poku/commit/e954336b33dae7f8765e667f193020c3d8f2099c))

## [2.0.0](https://github.com/wellwelwel/poku/compare/v1.23.0...v2.0.0) (2024-07-11)


### ⚠ BREAKING CHANGES

* drop `beforeEach` and `afterEach` support for each `assert` ([#539](https://github.com/wellwelwel/poku/issues/539))
* drop `assertPromise` helper ([#538](https://github.com/wellwelwel/poku/issues/538))
* change `listFiles` helper from sync to async ([#537](https://github.com/wellwelwel/poku/issues/537))
* drop deprecated methods and options ([#536](https://github.com/wellwelwel/poku/issues/536))
* drop support for Node.js 6 and 7 ([#534](https://github.com/wellwelwel/poku/issues/534))

### Features

* support for `strict` assertions ([#541](https://github.com/wellwelwel/poku/issues/541)) ([68dae82](https://github.com/wellwelwel/poku/commit/68dae82e9783b367e2b59622386c3a878d4b8d37))


### Miscellaneous Chores

* change `listFiles` helper from sync to async ([#537](https://github.com/wellwelwel/poku/issues/537)) ([945c4fb](https://github.com/wellwelwel/poku/commit/945c4fb82ee2a05f8ec1234a82d79876c36ebe55))
* drop `assertPromise` helper ([#538](https://github.com/wellwelwel/poku/issues/538)) ([954ca1b](https://github.com/wellwelwel/poku/commit/954ca1bc7e661f6e45834030546abefd10d92857))
* drop `beforeEach` and `afterEach` support for each `assert` ([#539](https://github.com/wellwelwel/poku/issues/539)) ([a8455a7](https://github.com/wellwelwel/poku/commit/a8455a7a1ca708f285533001442a0ce11a233285))
* drop deprecated methods and options ([#536](https://github.com/wellwelwel/poku/issues/536)) ([ae6ff4b](https://github.com/wellwelwel/poku/commit/ae6ff4b702bc03685cefc8a6e2ae019437c79b0e))
* drop support for Node.js 6 and 7 ([#534](https://github.com/wellwelwel/poku/issues/534)) ([a11b1b4](https://github.com/wellwelwel/poku/commit/a11b1b4e47b60fc3cbffe5e8c18c75f78c9e871f))

## [1.23.0](https://github.com/wellwelwel/poku/compare/v1.22.0...v1.23.0) (2024-07-09)


### Features

* add out-of-box support for `.env` files ([#527](https://github.com/wellwelwel/poku/issues/527)) ([4ef3ecf](https://github.com/wellwelwel/poku/commit/4ef3ecfbd3810365abf8c36418155749356b787d))

## [1.22.0](https://github.com/wellwelwel/poku/compare/v1.21.0...v1.22.0) (2024-07-08)


### Features

* **skip:** allow to skip tests ([#523](https://github.com/wellwelwel/poku/issues/523)) ([fccfb0d](https://github.com/wellwelwel/poku/commit/fccfb0d59bfd8d25d1af46fbbb705f219c2cb821))

## [1.21.0](https://github.com/wellwelwel/poku/compare/v1.20.2...v1.21.0) (2024-07-02)


### Features

* **watch:** reset and rerun all tests by entering `rs` ([#493](https://github.com/wellwelwel/poku/issues/493)) ([8a27789](https://github.com/wellwelwel/poku/commit/8a27789459955250549d47a7d9deb3ffdcd557e9))

## [1.20.2](https://github.com/wellwelwel/poku/compare/v1.20.1...v1.20.2) (2024-07-01)


### Bug Fixes

* **beforeEach and afterEach:** show proper callback name ([#490](https://github.com/wellwelwel/poku/issues/490)) ([812744d](https://github.com/wellwelwel/poku/commit/812744d8fe2e7b74380d02a47966ea69df671e60))
* **logs:** respect `quiet` option ([#492](https://github.com/wellwelwel/poku/issues/492)) ([aabb1b3](https://github.com/wellwelwel/poku/commit/aabb1b36105415512e9aaf02ad1c418dad6d4dc0))

## [1.20.1](https://github.com/wellwelwel/poku/compare/v1.20.0...v1.20.1) (2024-06-26)


### Bug Fixes

* **beforeEach and afterEach:** end with the proper exit code ([#471](https://github.com/wellwelwel/poku/issues/471)) ([716cf5c](https://github.com/wellwelwel/poku/commit/716cf5c82c460b1f0411bdc72f2fda356ee7f621))
* recognize `.mts` and `.cts` extensions as TS files ([#474](https://github.com/wellwelwel/poku/issues/474)) ([c073ed3](https://github.com/wellwelwel/poku/commit/c073ed365d3998c2ca373976af946a3cf6dbfa89))

## [1.20.0](https://github.com/wellwelwel/poku/compare/v1.19.0...v1.20.0) (2024-06-25)


### Features

* **processes:** `waitForExpectedResult` helper ([#461](https://github.com/wellwelwel/poku/issues/461)) ([7e08d59](https://github.com/wellwelwel/poku/commit/7e08d5966b388824571022ffd158f77b1605f02e))


### Bug Fixes

* **watch:** map line-breaking imports ([#463](https://github.com/wellwelwel/poku/issues/463)) ([0d82461](https://github.com/wellwelwel/poku/commit/0d82461c7df314341f8b04ba74511653cf2230c7))

## [1.19.0](https://github.com/wellwelwel/poku/compare/v1.18.0...v1.19.0) (2024-06-24)


### Features

* **containers:** dockerfile and compose API helpers ([#442](https://github.com/wellwelwel/poku/issues/442)) ([ed3d8c6](https://github.com/wellwelwel/poku/commit/ed3d8c68cf1001239a17d501575def07871c1ff4))
* **processes:** `waitForPort` helper ([#452](https://github.com/wellwelwel/poku/issues/452)) ([01751f8](https://github.com/wellwelwel/poku/commit/01751f8aaf8716bad24e149efe1bbfdb9a936913))

## [1.18.0](https://github.com/wellwelwel/poku/compare/v1.17.1...v1.18.0) (2024-06-21)


### Features

* **watch:** recursive deep level support ([#422](https://github.com/wellwelwel/poku/issues/422)) ([e1ffae0](https://github.com/wellwelwel/poku/commit/e1ffae03a25c57c04ed25556c27d4f8d59f958a1))

## [1.17.1](https://github.com/wellwelwel/poku/compare/v1.17.0...v1.17.1) (2024-06-17)


### Bug Fixes

* **assert:** `Map`, `Set` and `Symbol` aren't parsed ([#405](https://github.com/wellwelwel/poku/issues/405)) ([9ab7202](https://github.com/wellwelwel/poku/commit/9ab72027c96928a310595ef5e335a7d79670950b))

## [1.17.0](https://github.com/wellwelwel/poku/compare/v1.16.0...v1.17.0) (2024-06-15)


### Features

* watch dynamic imports ([#397](https://github.com/wellwelwel/poku/issues/397)) ([fd4fe6a](https://github.com/wellwelwel/poku/commit/fd4fe6a2fca1b5882c07d888e80ceae202b03051))

## [1.16.0](https://github.com/wellwelwel/poku/compare/v1.15.1...v1.16.0) (2024-06-14)


### Features

* introduce `watch` mode ([#393](https://github.com/wellwelwel/poku/issues/393)) ([8b816f7](https://github.com/wellwelwel/poku/commit/8b816f78b8569f9fafba2eb177c3c43952dfc9ee))

## [1.15.1](https://github.com/wellwelwel/poku/compare/v1.15.0...v1.15.1) (2024-06-12)


### Bug Fixes

* **logs:** properly show failures in parallel runs ([#382](https://github.com/wellwelwel/poku/issues/382)) ([964b5a2](https://github.com/wellwelwel/poku/commit/964b5a22ddba424b38ab5fe43bd9406b578a7615))

## [1.15.0](https://github.com/wellwelwel/poku/compare/v1.14.1...v1.15.0) (2024-06-10)


### Features

* **cli:** show individual and total test execution times ([#359](https://github.com/wellwelwel/poku/issues/359)) ([56f08d0](https://github.com/wellwelwel/poku/commit/56f08d00a925807b957585b5964497f1973388ee))
* **cli:** show paths and options when using `--debug` ([#358](https://github.com/wellwelwel/poku/issues/358)) ([1c0da5c](https://github.com/wellwelwel/poku/commit/1c0da5cd7a874f64a9ed8b2888e3dd6c7007822e))
* **describe:** support for Node.js familiar API usage ([#353](https://github.com/wellwelwel/poku/issues/353)) ([b423a7e](https://github.com/wellwelwel/poku/commit/b423a7e175f1caecc9b2719a45ee784bd974d67c))
* **it:** support for Node.js familiar API usage ([#354](https://github.com/wellwelwel/poku/issues/354)) ([c7b2b48](https://github.com/wellwelwel/poku/commit/c7b2b488261d2c20708db9ed37f1a83e5dedf2ff))
* **test:** support for Node.js familiar API usage ([#352](https://github.com/wellwelwel/poku/issues/352)) ([1c425e1](https://github.com/wellwelwel/poku/commit/1c425e15869e3135f9d47814234d22a32f5e9159))


### Bug Fixes

* **logs:** improve output for `test`, `describe` and `it` ([#357](https://github.com/wellwelwel/poku/issues/357)) ([a6facf0](https://github.com/wellwelwel/poku/commit/a6facf0f66a23eda0b3e5ef74547c2dac50ab575))
* **perf:** improve validations, recursions, logs and imports ([#346](https://github.com/wellwelwel/poku/issues/346)) ([89bcac3](https://github.com/wellwelwel/poku/commit/89bcac34a6f82d1c44c68c5d092e4f75d6d18605))

## [1.14.1](https://github.com/wellwelwel/poku/compare/v1.14.0...v1.14.1) (2024-06-05)


### Bug Fixes

* **cli:** improve performance and indentation ([#333](https://github.com/wellwelwel/poku/issues/333)) ([5efe7d0](https://github.com/wellwelwel/poku/commit/5efe7d0c25a87f7d77bec63f8d78192af3bf11d3))
* **cli:** show external errors without requiring debugging ([#335](https://github.com/wellwelwel/poku/issues/335)) ([f954089](https://github.com/wellwelwel/poku/commit/f9540893f9a71c467b09630c112709802216d994))

## [1.14.0](https://github.com/wellwelwel/poku/compare/v1.13.0...v1.14.0) (2024-05-29)


### Features

* **deno:** allow direct CommonJS execution in Deno ([#300](https://github.com/wellwelwel/poku/issues/300)) ([fa358b5](https://github.com/wellwelwel/poku/commit/fa358b5515d7b1ab70bb807359cca6127e45f900))

## [1.13.0](https://github.com/wellwelwel/poku/compare/v1.12.1...v1.13.0) (2024-05-23)


### Features

* **deno:** support for custom `allow` permissions ([#284](https://github.com/wellwelwel/poku/issues/284)) ([4e551f6](https://github.com/wellwelwel/poku/commit/4e551f6c99fd6b7ff74a671fa441ac8279cf4a3c))
* **deno:** support for custom `deny` permissions ([#286](https://github.com/wellwelwel/poku/issues/286)) ([3172c4b](https://github.com/wellwelwel/poku/commit/3172c4b14be3ca20b52d6dc4efa068cd89766875))

## [1.12.1](https://github.com/wellwelwel/poku/compare/v1.12.0...v1.12.1) (2024-05-19)


### Bug Fixes

* **assert:** improve multi-depth logs ([#265](https://github.com/wellwelwel/poku/issues/265)) ([f7abbfa](https://github.com/wellwelwel/poku/commit/f7abbfac0044995578d4a3b3603465c756a799fb))

## [1.12.0](https://github.com/wellwelwel/poku/compare/v1.11.0...v1.12.0) (2024-05-18)


### Features

* **test runner:** add concurrency limit option ([#260](https://github.com/wellwelwel/poku/issues/260)) ([58c9dc0](https://github.com/wellwelwel/poku/commit/58c9dc0a185d4752c32a6f907be09ecc490cdcf6))

## [1.11.0](https://github.com/wellwelwel/poku/compare/v1.10.2...v1.11.0) (2024-05-16)


### Features

* **kill, getPIDs:** find and kill processes by ports and PIDs ([#247](https://github.com/wellwelwel/poku/issues/247)) ([13305cf](https://github.com/wellwelwel/poku/commit/13305cf82a787b8f2e68abd45d3a3b0f7cfae9ba))

## [1.10.2](https://github.com/wellwelwel/poku/compare/v1.10.1...v1.10.2) (2024-05-15)


### Bug Fixes

* **Bun:** close only listening PIDs ([#245](https://github.com/wellwelwel/poku/issues/245)) ([e9e36a2](https://github.com/wellwelwel/poku/commit/e9e36a2932e8a824249202b7e1b7aaaa7bf40ebf))

## [1.10.1](https://github.com/wellwelwel/poku/compare/v1.10.0...v1.10.1) (2024-05-14)


### Bug Fixes

* **startScript:** disable throw for Bun and Deno ([#242](https://github.com/wellwelwel/poku/issues/242)) ([0619688](https://github.com/wellwelwel/poku/commit/0619688c5062eafefdd3209d78165c218694fece))

## [1.10.0](https://github.com/wellwelwel/poku/compare/v1.9.4...v1.10.0) (2024-05-12)


### Features

* **poku:** add fail-fast option ([#226](https://github.com/wellwelwel/poku/issues/226)) ([c204c5d](https://github.com/wellwelwel/poku/commit/c204c5d47883e1ae08d442da90ff468d08dfa2c7))

## [1.9.4](https://github.com/wellwelwel/poku/compare/v1.9.3...v1.9.4) (2024-04-26)


### Bug Fixes

* **Windows:** adapt for Node.js breaking change ([#210](https://github.com/wellwelwel/poku/issues/210)) ([71d36e9](https://github.com/wellwelwel/poku/commit/71d36e9cebcc76f8fa06e603401e543e299cf57c))

## [1.9.3](https://github.com/wellwelwel/poku/compare/v1.9.2...v1.9.3) (2024-03-24)


### Bug Fixes

* **assert:** allow custom message for `ifError` ([#147](https://github.com/wellwelwel/poku/issues/147)) ([7252fd4](https://github.com/wellwelwel/poku/commit/7252fd45289a91478974a846582b3bd522dfa094))
* **Windows, Bun & Deno:** startService doesn't ends ([#118](https://github.com/wellwelwel/poku/issues/118)) ([2dd7fe0](https://github.com/wellwelwel/poku/commit/2dd7fe02b46772862d2ca78dc98de681e75d285c))

## [1.9.2](https://github.com/wellwelwel/poku/compare/v1.9.1...v1.9.2) (2024-03-16)


### Bug Fixes

* **compatibility:** add support for TypeScript 4.7 or higher ([#114](https://github.com/wellwelwel/poku/issues/114)) ([b44f965](https://github.com/wellwelwel/poku/commit/b44f9652ae4156a982c7886e5094ae2a9ec9e9f2))
* conflict when using "eachs" for both test and assert ([#117](https://github.com/wellwelwel/poku/issues/117)) ([68e72eb](https://github.com/wellwelwel/poku/commit/68e72eb3daaaf5ee4640347b89e823d70a283b71))

## [1.9.1](https://github.com/wellwelwel/poku/compare/v1.9.0...v1.9.1) (2024-03-15)


### Bug Fixes

* **test runner:** ensure all logs when using `debug` option ([#112](https://github.com/wellwelwel/poku/issues/112)) ([42a1e5e](https://github.com/wellwelwel/poku/commit/42a1e5eecc60547226c9539a2adac3d354817fde))

## [1.9.0](https://github.com/wellwelwel/poku/compare/v1.8.1...v1.9.0) (2024-03-10)


### Features

* introduce `startScript` and `startService` ([#91](https://github.com/wellwelwel/poku/issues/91)) ([bc414bb](https://github.com/wellwelwel/poku/commit/bc414bb1bea57209b33334963e198dc155378e3b))

## [1.8.1](https://github.com/wellwelwel/poku/compare/v1.8.0...v1.8.1) (2024-03-05)


### Bug Fixes

* **Windows:** adapt path sanitization and npx.cmd ([#80](https://github.com/wellwelwel/poku/issues/80)) ([a30359d](https://github.com/wellwelwel/poku/commit/a30359d1e2e4b01b5a2479cf28d97cadc5f3f155))

## [1.8.0](https://github.com/wellwelwel/poku/compare/v1.7.0...v1.8.0) (2024-03-04)


### Features

* add `test` helper ([#71](https://github.com/wellwelwel/poku/issues/71)) ([a4ea046](https://github.com/wellwelwel/poku/commit/a4ea046f10e893c262f96fdd4f1c4ac3977cb5f0))

## [1.7.0](https://github.com/wellwelwel/poku/compare/v1.6.1...v1.7.0) (2024-03-03)


### Features

* **docs:** introduce Portuguese BR docs ([#66](https://github.com/wellwelwel/poku/issues/66)) ([9a6dc87](https://github.com/wellwelwel/poku/commit/9a6dc871261fc89203c33de758e946df3f555ab0))
* **logs:** simplify the describe ([#63](https://github.com/wellwelwel/poku/issues/63)) ([790ced0](https://github.com/wellwelwel/poku/commit/790ced0fab67f2e6a5de37e571a4e5343852f548))

## [1.6.1](https://github.com/wellwelwel/poku/compare/v1.6.0...v1.6.1) (2024-03-01)


### Bug Fixes

* **bun:** file path is not parsed ([#58](https://github.com/wellwelwel/poku/issues/58)) ([dad9498](https://github.com/wellwelwel/poku/commit/dad9498b8f6392343da1443d0f7913ec63216126))

## [1.6.0](https://github.com/wellwelwel/poku/compare/v1.5.1...v1.6.0) (2024-02-29)


### Features

* innovating `beforeEach` and `afterEach` ([#53](https://github.com/wellwelwel/poku/issues/53)) ([3ea3a12](https://github.com/wellwelwel/poku/commit/3ea3a1227ee1fd897759fc47b24511f904f6b927))
* support target file and directories ([#47](https://github.com/wellwelwel/poku/issues/47)) ([4353996](https://github.com/wellwelwel/poku/commit/43539969f9f2a444026ba52cc9e77a440953cea1))

## [1.5.1](https://github.com/wellwelwel/poku/compare/v1.5.0...v1.5.1) (2024-02-28)


### Bug Fixes

* **security:** sanitize path and prevent shell scripts ([#33](https://github.com/wellwelwel/poku/issues/33)) ([39f7d8c](https://github.com/wellwelwel/poku/commit/39f7d8c8b6e5e18a66f56581a6e0665132baa04c))

## [1.5.0](https://github.com/wellwelwel/poku/compare/v1.4.0...v1.5.0) (2024-02-26)


### Features

* **assert:** automatic describe it ([#29](https://github.com/wellwelwel/poku/issues/29)) ([77c0b54](https://github.com/wellwelwel/poku/commit/77c0b541607c69e1df7b5ded57e13f274459c130))


### Bug Fixes

* **filter:** include both .test. and .spec. as default ([#27](https://github.com/wellwelwel/poku/issues/27)) ([9172160](https://github.com/wellwelwel/poku/commit/91721608d5c102d81aa05a309743579fdf06b7ae))

## [1.4.0](https://github.com/wellwelwel/poku/compare/v1.3.1...v1.4.0) (2024-02-22)


### Features

* **website:** introduce Poku's website ([#20](https://github.com/wellwelwel/poku/issues/20)) ([172f081](https://github.com/wellwelwel/poku/commit/172f08110aecf9c82ff2120f085334c6c6f5740f))

## [1.3.1](https://github.com/wellwelwel/poku/compare/v1.3.0...v1.3.1) (2024-02-20)


### Bug Fixes

* **cli:** allow no log and log success options ([#15](https://github.com/wellwelwel/poku/issues/15)) ([bff6a15](https://github.com/wellwelwel/poku/commit/bff6a1588a80823ac23ca078faad057a38e2b268))

## [1.3.0](https://github.com/wellwelwel/poku/compare/v1.2.0...v1.3.0) (2024-02-19)


### Features

* **assert:** human readability `assert` ([#14](https://github.com/wellwelwel/poku/issues/14)) ([66e5a52](https://github.com/wellwelwel/poku/commit/66e5a52051d40b741a27c9634e73f380a99d8e0b))
* **CLI:** flexible include ([#12](https://github.com/wellwelwel/poku/issues/12)) ([ec63f28](https://github.com/wellwelwel/poku/commit/ec63f281fe5fe3cc938537b6e167d9416c41c6cd))

## [1.2.0](https://github.com/wellwelwel/poku/compare/v1.1.1...v1.2.0) (2024-02-18)


### Features

* add listFiles method ([#10](https://github.com/wellwelwel/poku/issues/10)) ([0b78815](https://github.com/wellwelwel/poku/commit/0b78815e08722635934a9fef793dd5f11b7458d3))
* add option exclude ([#7](https://github.com/wellwelwel/poku/issues/7)) ([74becbc](https://github.com/wellwelwel/poku/commit/74becbc36e223abc8b580ac1ef8eb86a7ea8621a))
* set platform manually ([#11](https://github.com/wellwelwel/poku/issues/11)) ([e681281](https://github.com/wellwelwel/poku/commit/e681281ffdc08718f96e5b6b4c526d4bf8c8559f))


### Bug Fixes

* **CLI:** support parallel option ([#9](https://github.com/wellwelwel/poku/issues/9)) ([f32d20a](https://github.com/wellwelwel/poku/commit/f32d20ad25707c46044d50500c3db82d40e157b9))

## [1.1.1](https://github.com/wellwelwel/poku/compare/v1.1.0...v1.1.1) (2024-02-15)


### Bug Fixes

* **filter:** support multiple files on CLI ([#5](https://github.com/wellwelwel/poku/issues/5)) ([76da3d1](https://github.com/wellwelwel/poku/commit/76da3d1903c21db984489f07fb5a5de8292abeaa))

## [1.1.0](https://github.com/wellwelwel/poku/compare/v1.0.0...v1.1.0) (2024-02-15)


### Features

* befriend Bun and Deno ([#2](https://github.com/wellwelwel/poku/issues/2)) ([7d11888](https://github.com/wellwelwel/poku/commit/7d1188802f99a8516119764ca9d83f397132fb9c))

## 1.0.0 (2024-02-13)


### Features

* introduce CLI usage ([4e77c0c](https://github.com/wellwelwel/poku/commit/4e77c0cae077215824748ee18adbfdd56e67aac7))
* Poku's birth ([599c73a](https://github.com/wellwelwel/poku/commit/599c73a63af9c329408da78a79b844065d1dbbc5))
* support parallel running ([778350a](https://github.com/wellwelwel/poku/commit/778350aca9fbc8298e8f44a24e038fdb6525eff0))


### Bug Fixes

* process exit on parallel runs ([d4da908](https://github.com/wellwelwel/poku/commit/d4da908ee7ea632f4e15bf81d3a10826d448ac72))
* **types:** expose types ([696b74d](https://github.com/wellwelwel/poku/commit/696b74d3316a01ad149d56387097432a20c2a0a2))
* **types:** remove tests from compilation ([3bc6a65](https://github.com/wellwelwel/poku/commit/3bc6a657fbc039b844585e5de66732782860e3b6))
