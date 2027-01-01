# [1.7.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.5.0...v1.7.0) (2026-05-05)


### Features

* add camunda-transaction-boundaries plugin for Camunda 7 modeler ([#43](https://github.com/emaarco/slidev-addon-bpmn/issues/43)) ([7bfeb50](https://github.com/emaarco/slidev-addon-bpmn/commit/7bfeb50d0ca772b1644340ee9bc3d822654f2d7d)), closes [#42](https://github.com/emaarco/slidev-addon-bpmn/issues/42)
* **bpmn:** scale simulation chrome, add fullscreen mode, centre diagrams ([#49](https://github.com/emaarco/slidev-addon-bpmn/issues/49)) ([f307325](https://github.com/emaarco/slidev-addon-bpmn/commit/f307325914e79b0f7ec1172122fcef8797eebe0b)), closes [#48](https://github.com/emaarco/slidev-addon-bpmn/issues/48) [package.json#files](https://github.com/package.json/issues/files)

# [1.5.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.3.0...v1.5.0) (2026-04-24)


### Features

* add engine prop to BpmnModeler for Zeebe and Camunda 7 properties panel ([#40](https://github.com/emaarco/slidev-addon-bpmn/issues/40)) ([f51911b](https://github.com/emaarco/slidev-addon-bpmn/commit/f51911b6fe45321fc8b22ff26ac0940546da3e73)), closes [#39](https://github.com/emaarco/slidev-addon-bpmn/issues/39)
* add interactive BpmnModeler component ([#31](https://github.com/emaarco/slidev-addon-bpmn/issues/31)) ([6f27835](https://github.com/emaarco/slidev-addon-bpmn/commit/6f27835a7ed4a21233cd8843a9daa85da2d389d9)), closes [#12](https://github.com/emaarco/slidev-addon-bpmn/issues/12)

# [1.3.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.2.1...v1.3.0) (2026-04-03)


### Bug Fixes

* improve Bpmn viewer sizing and alignment ([#33](https://github.com/emaarco/slidev-addon-bpmn/issues/33)) ([1aa0e8c](https://github.com/emaarco/slidev-addon-bpmn/commit/1aa0e8c6ec9d48200abf38f7085dc24306a5a8e4))


### Features

* deploy live demo to GitHub Pages ([#27](https://github.com/emaarco/slidev-addon-bpmn/issues/27)) ([31b93b5](https://github.com/emaarco/slidev-addon-bpmn/commit/31b93b5a2af1899027dff55001e8b58e93099156))

## [2.19.3](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.19.2...v2.19.3) (2027-01-01)


### Bug Fixes

* **deps:** bump the npm-minor-patch group with 12 updates ([#280](https://github.com/emaarco/slidev-addon-diagram-js/issues/280)) ([27708c3](https://github.com/emaarco/slidev-addon-diagram-js/commit/27708c39a32cc48d857baf36c2b76f4b535977b7))
* **deps:** bump the npm-minor-patch group with 8 updates ([#269](https://github.com/emaarco/slidev-addon-diagram-js/issues/269)) ([c72564b](https://github.com/emaarco/slidev-addon-diagram-js/commit/c72564b873533ee1b13240672561d6f6ea4a313c))
* **deps:** bump the npm-minor-patch group with 9 updates ([#271](https://github.com/emaarco/slidev-addon-diagram-js/issues/271)) ([d1eeda4](https://github.com/emaarco/slidev-addon-diagram-js/commit/d1eeda42ac8bba5fcbd3bf01fb19d776ba9d2beb))
* **deps:** bump the npm-minor-patch group with 9 updates ([#272](https://github.com/emaarco/slidev-addon-diagram-js/issues/272)) ([1eacd55](https://github.com/emaarco/slidev-addon-diagram-js/commit/1eacd5581b361f3882838178895cbb5f9f9948f2))

## [2.19.2](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.19.1...v2.19.2) (2026-12-08)


### Miscellaneous Chores

* start the demo deck light and show theme="dark" on dark slides ([#267](https://github.com/emaarco/slidev-addon-diagram-js/issues/267)) ([d965848](https://github.com/emaarco/slidev-addon-diagram-js/commit/d9658485b188099ecd6d0430feb45189ee764066))

## [2.19.1](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.19.0...v2.19.1) (2026-12-07)


### Bug Fixes

* fit a decision table's last rule on its tile and keep the DRD clear of its name box ([#263](https://github.com/emaarco/slidev-addon-diagram-js/issues/263)) ([66cfe98](https://github.com/emaarco/slidev-addon-diagram-js/commit/66cfe98365f509a706391887d0b40036f3234c39))

## [2.19.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.18.0...v2.19.0) (2026-12-07)


### Features

* add an outline, a source view and a More menu with export and Save as to the workspace ([#243](https://github.com/emaarco/slidev-addon-diagram-js/issues/243)) ([5b17169](https://github.com/emaarco/slidev-addon-diagram-js/commit/5b1716964164e6d5cae67031a152922df4d883fc)), closes [#237](https://github.com/emaarco/slidev-addon-diagram-js/issues/237)
* carry DRD values between tile and workspace on dmn-js-simulation 0.9 ([#258](https://github.com/emaarco/slidev-addon-diagram-js/issues/258)) ([3381c40](https://github.com/emaarco/slidev-addon-diagram-js/commit/3381c4061d8dced56703d93c8b4ca0ba8b76cb31))
* control the token simulation from a Simulate button, its own toolbar and a log panel ([#253](https://github.com/emaarco/slidev-addon-diagram-js/issues/253)) ([cf36ccd](https://github.com/emaarco/slidev-addon-diagram-js/commit/cf36ccd3c671952cace64f6f3b7c173cf5e34859))
* fit DMN decision tables in dmn-js' own look to the tile, Open in their head row, zoomable in the workspace ([#256](https://github.com/emaarco/slidev-addon-diagram-js/issues/256)) ([3f46fbf](https://github.com/emaarco/slidev-addon-diagram-js/commit/3f46fbf24ad07d34863c7b772bd5edcac5737834))
* group the zoom panel with the bpmn.io mark, add zoom keys and put the DRD name box beside the palette ([#252](https://github.com/emaarco/slidev-addon-diagram-js/issues/252)) ([e193490](https://github.com/emaarco/slidev-addon-diagram-js/commit/e1934900bc6f65e40554b020862e2cc128b96cbe))
* move the BPMN data controls into a data pill on the tile and in the workspace ([#246](https://github.com/emaarco/slidev-addon-diagram-js/issues/246)) ([7b9ea81](https://github.com/emaarco/slidev-addon-diagram-js/commit/7b9ea815db5f05fc4637f00227711e3be1d30d4c))
* open every interactive tile in a workspace window, with Save next to Done ([#242](https://github.com/emaarco/slidev-addon-diagram-js/issues/242)) ([0f55b2e](https://github.com/emaarco/slidev-addon-diagram-js/commit/0f55b2e3cc6a5a39476df52f1a4f9c0efcfbba2e)), closes [#237](https://github.com/emaarco/slidev-addon-diagram-js/issues/237)
* open the data simulation's variables from the token simulation's controls ([#254](https://github.com/emaarco/slidev-addon-diagram-js/issues/254)) ([88b3ddc](https://github.com/emaarco/slidev-addon-diagram-js/commit/88b3ddcccf5fb6eac11af29fc673f28ffa57bcd4))
* put DmnSimulate's inputs in a value row under the table header and a decision's inputs in the data pill ([#247](https://github.com/emaarco/slidev-addon-diagram-js/issues/247)) ([8522374](https://github.com/emaarco/slidev-addon-diagram-js/commit/852237484a90c633b52ea989e90eaca0b1824e39))
* save edited and new diagrams with the save prop ([#234](https://github.com/emaarco/slidev-addon-diagram-js/issues/234)) ([8915326](https://github.com/emaarco/slidev-addon-diagram-js/commit/8915326bee3476c10ce33f3762a9fbbaff2ed536)), closes [#120](https://github.com/emaarco/slidev-addon-diagram-js/issues/120)
* simulate DMN decisions with @emaarco/dmn-js-simulation's own UI beside a shared Simulate button ([#255](https://github.com/emaarco/slidev-addon-diagram-js/issues/255)) ([ba77028](https://github.com/emaarco/slidev-addon-diagram-js/commit/ba77028298349660b768579ad1eedb5c14e73e5f))
* switch between Model, Simulate and Path in the workspace, drill into DMN decisions and open DmnSimulate's table there ([#244](https://github.com/emaarco/slidev-addon-diagram-js/issues/244)) ([4bc8ae5](https://github.com/emaarco/slidev-addon-diagram-js/commit/4bc8ae55aaf0b73056e4cfcee5615d57486956c5))
* theme the tile and the fullscreen modeler through neutral variables ([#241](https://github.com/emaarco/slidev-addon-diagram-js/issues/241)) ([306f737](https://github.com/emaarco/slidev-addon-diagram-js/commit/306f7375a0535652ba5c70b7c836179ed1d71981)), closes [#236](https://github.com/emaarco/slidev-addon-diagram-js/issues/236)


### Bug Fixes

* centre the Open button's label on its icon and even out its padding ([#249](https://github.com/emaarco/slidev-addon-diagram-js/issues/249)) ([d1f4a23](https://github.com/emaarco/slidev-addon-diagram-js/commit/d1f4a23a8a525babd90be338b94c66842d76638b))
* drop the browser focus ring from a tile's diagram canvas ([#259](https://github.com/emaarco/slidev-addon-diagram-js/issues/259)) ([0dffce4](https://github.com/emaarco/slidev-addon-diagram-js/commit/0dffce454109ae752853105c53acd7e47fc925f4))
* fit the diagram above the data pill on a tile and keep the bpmn.io watermark off a decision table's rules ([#248](https://github.com/emaarco/slidev-addon-diagram-js/issues/248)) ([37bfa1c](https://github.com/emaarco/slidev-addon-diagram-js/commit/37bfa1cadb176e35166b38ab1e8ce3afbf2a8d67))
* give a decision table's inputs and outputs the width and keep empty annotations narrow ([#257](https://github.com/emaarco/slidev-addon-diagram-js/issues/257)) ([c2eaf43](https://github.com/emaarco/slidev-addon-diagram-js/commit/c2eaf4321540f52511e48c9fcdd662fcc436722a))
* keep a frameless DRD clear of its definitions box ([#240](https://github.com/emaarco/slidev-addon-diagram-js/issues/240)) ([817c3dc](https://github.com/emaarco/slidev-addon-diagram-js/commit/817c3dc35d80c6120c5f8941022ee73b8fe3c150)), closes [#236](https://github.com/emaarco/slidev-addon-diagram-js/issues/236)
* keep the Open button's surface against a deck's button reset ([#250](https://github.com/emaarco/slidev-addon-diagram-js/issues/250)) ([d09d9c9](https://github.com/emaarco/slidev-addon-diagram-js/commit/d09d9c931ce1bca268a7e4e89965af7c83f944c7))

## [2.18.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.17.0...v2.18.0) (2026-12-03)


### Features

* frame the interactive tile and follow the theme accent ([#231](https://github.com/emaarco/slidev-addon-diagram-js/issues/231)) ([9d6cd25](https://github.com/emaarco/slidev-addon-diagram-js/commit/9d6cd25f1c29e374869ad35c140fb135a8bd6ce2)), closes [#230](https://github.com/emaarco/slidev-addon-diagram-js/issues/230)
* zoom from group to group of a BPMN process with BpmnExplore ([#233](https://github.com/emaarco/slidev-addon-diagram-js/issues/233)) ([1af7dfa](https://github.com/emaarco/slidev-addon-diagram-js/commit/1af7dfa7040419a93322a35618686c43fec28cdc))

## [2.17.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.16.0...v2.17.0) (2026-12-02)


### Features

* simulate DmnSimulate with empty inputs and values outside the listed ones ([#229](https://github.com/emaarco/slidev-addon-diagram-js/issues/229)) ([cd6d94e](https://github.com/emaarco/slidev-addon-diagram-js/commit/cd6d94e5c2c0334ab10d23f740ed5df158c43988))


### Bug Fixes

* **deps:** bump the npm-minor-patch group with 12 updates ([#223](https://github.com/emaarco/slidev-addon-diagram-js/issues/223)) ([4106ae7](https://github.com/emaarco/slidev-addon-diagram-js/commit/4106ae771156a9abec196404a8460173d9324e63))
* **deps:** update @emaarco/dmn-js-simulation to 0.5.0 ([#226](https://github.com/emaarco/slidev-addon-diagram-js/issues/226)) ([b0f3d29](https://github.com/emaarco/slidev-addon-diagram-js/commit/b0f3d29c538e7076b325f2adbd8502d9a46f3c7c))
* **deps:** update @emaarco/dmn-js-simulation to 0.5.1 ([#228](https://github.com/emaarco/slidev-addon-diagram-js/issues/228)) ([a29c207](https://github.com/emaarco/slidev-addon-diagram-js/commit/a29c207004d9e9b39bfca556c1d158b81647ee4a))

## [2.16.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.15.0...v2.16.0) (2026-11-30)


### Features

* build up a Wardley Map click by click with WardleyMapExplore ([#219](https://github.com/emaarco/slidev-addon-diagram-js/issues/219)) ([e4b5eb9](https://github.com/emaarco/slidev-addon-diagram-js/commit/e4b5eb9a4452b8f3ac426c5632b5b7ecf8c8ac72))

## [2.15.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.14.1...v2.15.0) (2026-11-27)


### Features

* mark the path in BpmnModeler with pathSimulation and follow every edit ([#217](https://github.com/emaarco/slidev-addon-diagram-js/issues/217)) ([8ddf0c8](https://github.com/emaarco/slidev-addon-diagram-js/commit/8ddf0c825004f9b8a18ebf7c45d97d1a03ceb33b))

## [2.14.1](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.14.0...v2.14.1) (2026-11-27)


### Bug Fixes

* keep the variables without a control on "No data" and mark the path only once a control is set ([#214](https://github.com/emaarco/slidev-addon-diagram-js/issues/214)) ([e2e1495](https://github.com/emaarco/slidev-addon-diagram-js/commit/e2e1495ce3efc15100feb4d907fe13ec216313f1))

## [2.14.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.13.0...v2.14.0) (2026-11-27)


### Features

* start the path simulation with empty controls on "No data" and end the path at a gateway that waits for a value ([#212](https://github.com/emaarco/slidev-addon-diagram-js/issues/212)) ([6c81b4d](https://github.com/emaarco/slidev-addon-diagram-js/commit/6c81b4db5b1ef3f7f62542336ce56e5a9119272f))

## [2.13.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.12.0...v2.13.0) (2026-11-27)


### Features

* let the path simulation start without data and return to it with a "No data" scenario ([#210](https://github.com/emaarco/slidev-addon-diagram-js/issues/210)) ([b670395](https://github.com/emaarco/slidev-addon-diagram-js/commit/b670395541139837fcd91e37bc9cda1a30156ba2))

## [2.12.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.11.1...v2.12.0) (2026-11-26)


### Features

* run multi-instance activities and conditional flows with bpmn-js-data-simulation 0.6.0 and fix slider ranges ([#208](https://github.com/emaarco/slidev-addon-diagram-js/issues/208)) ([ff4a8d8](https://github.com/emaarco/slidev-addon-diagram-js/commit/ff4a8d84aefab04968a9730ee3678543a75d36a6))

## [2.11.1](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.11.0...v2.11.1) (2026-11-26)


### Bug Fixes

* keep the path simulation controls from reflowing when a switch toggles ([#206](https://github.com/emaarco/slidev-addon-diagram-js/issues/206)) ([391d2bd](https://github.com/emaarco/slidev-addon-diagram-js/commit/391d2bdd5032ea4fe0f842a50bfed88140043fde))

## [2.11.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.10.0...v2.11.0) (2026-11-26)


### Features

* add BpmnPathSimulation to show the path a process takes for given data ([#203](https://github.com/emaarco/slidev-addon-diagram-js/issues/203)) ([4d67c53](https://github.com/emaarco/slidev-addon-diagram-js/commit/4d67c538700c9bc5f413d48fa6e4111370f340d0))

## [2.10.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.9.0...v2.10.0) (2026-11-26)


### Features

* frame Event Storming boards closely and let decks hide the type captions ([#197](https://github.com/emaarco/slidev-addon-diagram-js/issues/197)) ([48ef398](https://github.com/emaarco/slidev-addon-diagram-js/commit/48ef3983d6267933b8f9a07a0f019289558f61a3)), closes [#157](https://github.com/emaarco/slidev-addon-diagram-js/issues/157)


### Bug Fixes

* **deps:** bump the npm-minor-patch group with 14 updates ([#193](https://github.com/emaarco/slidev-addon-diagram-js/issues/193)) ([67bdf0a](https://github.com/emaarco/slidev-addon-diagram-js/commit/67bdf0a2184d08aab4244d00cb35f3aa19563086))

## [2.9.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.8.0...v2.9.0) (2026-11-19)


### Features

* follow the deck's dark mode when no theme is set ([#191](https://github.com/emaarco/slidev-addon-diagram-js/issues/191)) ([5142ae4](https://github.com/emaarco/slidev-addon-diagram-js/commit/5142ae47ec6201709f5fcbceae4fe77c46627d73)), closes [#190](https://github.com/emaarco/slidev-addon-diagram-js/issues/190)

## [2.8.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.7.0...v2.8.0) (2026-11-19)


### Features

* **bpmn:** draw transaction boundaries in Miragon blue ([#188](https://github.com/emaarco/slidev-addon-diagram-js/issues/188)) ([4936776](https://github.com/emaarco/slidev-addon-diagram-js/commit/493677648d61c04fce39add4076a50caae1786c7))

## [2.7.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.6.0...v2.7.0) (2026-11-19)


### Features

* **miragon:** add theme="dark" to Team Topologies, Wardley Maps and Event Storming ([#186](https://github.com/emaarco/slidev-addon-diagram-js/issues/186)) ([efe4f10](https://github.com/emaarco/slidev-addon-diagram-js/commit/efe4f1090486064dc9d77f98522ce1df7a9f3e8e)), closes [#185](https://github.com/emaarco/slidev-addon-diagram-js/issues/185)

## [2.6.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.5.2...v2.6.0) (2026-11-18)


### Features

* **modeler:** follow theme="dark" in the fullscreen BPMN and DMN modelers ([#183](https://github.com/emaarco/slidev-addon-diagram-js/issues/183)) ([9fb22ca](https://github.com/emaarco/slidev-addon-diagram-js/commit/9fb22ca5191431883383e2eb1449fcb0147bca7d))

## [2.5.2](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.5.1...v2.5.2) (2026-11-18)


### Bug Fixes

* **dmn:** render the DRD definitions box dark with theme="dark" ([#181](https://github.com/emaarco/slidev-addon-diagram-js/issues/181)) ([fc63cda](https://github.com/emaarco/slidev-addon-diagram-js/commit/fc63cda71ec733645ff75b04272c31529a6a7c87))

## [2.5.1](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.5.0...v2.5.1) (2026-11-18)


### Bug Fixes

* **deps:** bump the npm-minor-patch group with 12 updates ([#177](https://github.com/emaarco/slidev-addon-diagram-js/issues/177)) ([fce6d16](https://github.com/emaarco/slidev-addon-diagram-js/commit/fce6d16916c893c700b9a751a210e44fe3699444))
* render the token simulation and toolbar buttons dark with theme="dark" ([#179](https://github.com/emaarco/slidev-addon-diagram-js/issues/179)) ([c8bc2c2](https://github.com/emaarco/slidev-addon-diagram-js/commit/c8bc2c221d5cf1fb82217753d78a7657ab6ad497))

## [2.5.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.4.0...v2.5.0) (2026-11-17)


### Features

* add a dark theme for dmn decision tables and the simulation ([#175](https://github.com/emaarco/slidev-addon-diagram-js/issues/175)) ([e55f76b](https://github.com/emaarco/slidev-addon-diagram-js/commit/e55f76b653ed4b5356abab91adcfcb13e78a34ea))

## [2.4.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.3.1...v2.4.0) (2026-11-17)


### Features

* add a dark theme for bpmn and dmn diagram previews ([#172](https://github.com/emaarco/slidev-addon-diagram-js/issues/172)) ([70dea96](https://github.com/emaarco/slidev-addon-diagram-js/commit/70dea964ef0c01a7ac1dde63f5d73c012c86a1bd))

## [2.3.1](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.3.0...v2.3.1) (2026-11-17)


### Bug Fixes

* keep modeler icons dark on decks with light text ([#170](https://github.com/emaarco/slidev-addon-diagram-js/issues/170)) ([3dbbfdb](https://github.com/emaarco/slidev-addon-diagram-js/commit/3dbbfdb7926dd0a4041f66f41cb718e2dd57f3e9))

## [2.3.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.2.4...v2.3.0) (2026-11-16)


### Features

* start the properties panel collapsed and add propertiesPanelOpen prop ([#165](https://github.com/emaarco/slidev-addon-diagram-js/issues/165)) ([0fc5ccf](https://github.com/emaarco/slidev-addon-diagram-js/commit/0fc5ccf2a5fc99b595f42e0676a7d2d7d9d01753))


### Bug Fixes

* **deps:** bump the npm-minor-patch group with 3 updates ([#160](https://github.com/emaarco/slidev-addon-diagram-js/issues/160)) ([4a4b01d](https://github.com/emaarco/slidev-addon-diagram-js/commit/4a4b01d487ad119bdedb4b1c23350780da9c2a2d))

## [2.2.4](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.2.3...v2.2.4) (2026-11-11)


### Bug Fixes

* **deps:** bump @emaarco/dmn-js-simulation to 0.4.1 for the dmn-js 18 peer ([#155](https://github.com/emaarco/slidev-addon-diagram-js/issues/155)) ([a523f5f](https://github.com/emaarco/slidev-addon-diagram-js/commit/a523f5ff207858210c53326a64f020f33ad60bd5))

## [2.2.3](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.2.2...v2.2.3) (2026-11-11)


### Bug Fixes

* **deps:** release runtime dependency bumps through dependabot ([#151](https://github.com/emaarco/slidev-addon-diagram-js/issues/151)) ([36e623e](https://github.com/emaarco/slidev-addon-diagram-js/commit/36e623eab318aebb6fbf88091d4a3bb0eccce280))

## [2.2.2](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.2.1...v2.2.2) (2026-10-23)


### Bug Fixes

* **deps:** update miragon renderers, bpmn-js, dmn-js and dev tooling ([#142](https://github.com/emaarco/slidev-addon-diagram-js/issues/142)) ([2f91364](https://github.com/emaarco/slidev-addon-diagram-js/commit/2f91364601f9049f006f12d08b841e1e0715f5c1))

## [2.2.1](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.2.0...v2.2.1) (2026-10-15)


### Bug Fixes

* show exclusive gateway markers in bike order example ([#138](https://github.com/emaarco/slidev-addon-diagram-js/issues/138)) ([e7fd857](https://github.com/emaarco/slidev-addon-diagram-js/commit/e7fd8576138c5610b5eb42fbff2d9f5e311b5772))

## [2.2.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.1.1...v2.2.0) (2026-10-15)


### Features

* simulate BPMN processes with process data ([#136](https://github.com/emaarco/slidev-addon-diagram-js/issues/136)) ([e26de86](https://github.com/emaarco/slidev-addon-diagram-js/commit/e26de866a64a3805334d840cc3e5c53fe82e3cc9))

## [2.1.1](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.1.0...v2.1.1) (2026-10-06)


### Bug Fixes

* resolve root-relative diagram paths inside the deck's base path ([#128](https://github.com/emaarco/slidev-addon-diagram-js/issues/128)) ([6e0cf0e](https://github.com/emaarco/slidev-addon-diagram-js/commit/6e0cf0e588c7bffa6c8fdcf6b95c47a86903cb4d))

## [2.1.0](https://github.com/emaarco/slidev-addon-diagram-js/compare/v2.0.0...v2.1.0) (2026-10-06)


### Features

* add Team Topologies, Wardley Maps and Event Storming support ([#124](https://github.com/emaarco/slidev-addon-diagram-js/issues/124)) ([b507f02](https://github.com/emaarco/slidev-addon-diagram-js/commit/b507f023fe5fa6cbea142b83f0f7de296b191805))

## [2.0.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.10.2...v2.0.0) (2026-10-06)


### ⚠ BREAKING CHANGES

* consolidate BPMN and DMN into slidev-addon-diagram-js ([#122](https://github.com/emaarco/slidev-addon-bpmn/issues/122))

### Features

* consolidate BPMN and DMN into slidev-addon-diagram-js ([#122](https://github.com/emaarco/slidev-addon-bpmn/issues/122)) ([abf40ab](https://github.com/emaarco/slidev-addon-bpmn/commit/abf40ab8868c65a3d60c0d103eac337d7d6879ba))

## [1.10.2](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.10.1...v1.10.2) (2026-09-21)


### Bug Fixes

* declare vue as peer dependency ([#112](https://github.com/emaarco/slidev-addon-bpmn/issues/112)) ([52ce0d2](https://github.com/emaarco/slidev-addon-bpmn/commit/52ce0d24510e9b59473633677b22436e317785b2))

## [1.10.1](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.10.0...v1.10.1) (2026-08-03)


### Bug Fixes

* migrate example deck to slidev-toolkit and repair static Bpmn rendering ([#91](https://github.com/emaarco/slidev-addon-bpmn/issues/91)) ([e632db9](https://github.com/emaarco/slidev-addon-bpmn/commit/e632db9da44f9631267d4a78838f4b80733d66ec))

## [1.10.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.9.0...v1.10.0) (2026-07-30)


### Features

* make Camunda 7 transaction boundaries toggleable via prop ([#87](https://github.com/emaarco/slidev-addon-bpmn/issues/87)) ([9d838db](https://github.com/emaarco/slidev-addon-bpmn/commit/9d838dbaccc6a78029405d3b460bc525c62fc39c))

## [1.9.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.8.1...v1.9.0) (2026-07-30)


### Features

* enable token simulation in BpmnModeler ([#86](https://github.com/emaarco/slidev-addon-bpmn/issues/86)) ([bc6a00f](https://github.com/emaarco/slidev-addon-bpmn/commit/bc6a00f21fcdf25d2051db49e52d2f8d4701b71b))


### Bug Fixes

* **deps:** pin @slidev/cli to 52.15.2 to avoid subpath navigation 404 ([#79](https://github.com/emaarco/slidev-addon-bpmn/issues/79)) ([f6173ec](https://github.com/emaarco/slidev-addon-bpmn/commit/f6173ec166dc25dff63f3d67280b2e278cd26f63))

## [1.8.1](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.8.0...v1.8.1) (2026-07-09)


### Bug Fixes

* **bpmn:** re-fit viewers when their container settles or resizes ([#77](https://github.com/emaarco/slidev-addon-bpmn/issues/77)) ([43a53f8](https://github.com/emaarco/slidev-addon-bpmn/commit/43a53f8aeef7c5c9174853057599aba2013b1305))

## [1.8.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.7.0...v1.8.0) (2026-07-09)


### Features

* **bpmn:** fill available space for small diagrams via configurable maxScale ([#75](https://github.com/emaarco/slidev-addon-bpmn/issues/75)) ([ddc926d](https://github.com/emaarco/slidev-addon-bpmn/commit/ddc926dde177d16a0dc9e0a60d7661bd2ce63dee))

## [1.2.1](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.2.0...v1.2.1) (2026-03-25)


### Bug Fixes

* perform review on repository level ([#16](https://github.com/emaarco/slidev-addon-bpmn/issues/16)) ([4211522](https://github.com/emaarco/slidev-addon-bpmn/commit/421152217684c4d35db939beb77e45488fbc8485))


### Features

* add create-ticket skill and GitHub issue templates ([#7](https://github.com/emaarco/slidev-addon-bpmn/issues/7)) ([36d91cf](https://github.com/emaarco/slidev-addon-bpmn/commit/36d91cfc546b441b2533324f84af1ccd2aa9b55a))
* integrate Portless for stable .localhost dev URLs ([#14](https://github.com/emaarco/slidev-addon-bpmn/issues/14)) ([04715af](https://github.com/emaarco/slidev-addon-bpmn/commit/04715af17c4860e1851736b4a3228923b76d3a67))
* replace static README image with animated GIF ([#17](https://github.com/emaarco/slidev-addon-bpmn/issues/17)) ([b694462](https://github.com/emaarco/slidev-addon-bpmn/commit/b6944626ac0556e8d36ac29c233049929723092f)), closes [#15](https://github.com/emaarco/slidev-addon-bpmn/issues/15)

# [1.2.0](https://github.com/emaarco/slidev-addon-bpmn/compare/v1.0.0...v1.2.0) (2026-02-16)


### Features

* add token-simulation component ([#2](https://github.com/emaarco/slidev-addon-bpmn/issues/2)) ([abf1273](https://github.com/emaarco/slidev-addon-bpmn/commit/abf12730f335318c2ce2d29afebc02a44c8d3bf5))
* render bpmnTokenSimulation component in pdf ([#4](https://github.com/emaarco/slidev-addon-bpmn/issues/4)) ([89405c4](https://github.com/emaarco/slidev-addon-bpmn/commit/89405c4bf22ac30f2c4c4b5df07c6e89019aac04))

# [1.0.0](https://github.com/emaarco/slidev-addon-bpmn/compare/20f28c103d4f83c182979fabbe3e52e4339af50b...v1.0.0) (2026-02-10)


### Features

* initial commit - slidev bpmn addon ([20f28c1](https://github.com/emaarco/slidev-addon-bpmn/commit/20f28c103d4f83c182979fabbe3e52e4339af50b))
