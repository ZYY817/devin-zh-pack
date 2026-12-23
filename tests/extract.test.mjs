// lazy i18n 资源 builder 发现的自动化测试。
// 运行: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverLazyResourceBuilders } from '../src/extract/index.mjs';

function lazyHost(registryEntries) {
  return [
    'function MT(){return(MT=e((()=>{x={},jT={translation:true}})))()};',
    'function FE(){return(FE=e((()=>{y={},PE={review:true}})))()};',
    `function lD(){return(lD=e((()=>{MT(),FE(),oD=jT,sD=PE,cD=[${registryEntries}]})))()};`,
  ].join('');
}

test('extract：English 在第一项时发现 lazy resource builders', () => {
  const r = discoverLazyResourceBuilders(lazyHost('{code:`en`,label:`English`},{code:`ja`}'));
  assert.equal(r.translation.functionName, 'MT');
  assert.equal(r.translation.resultVar, 'jT');
  assert.equal(r.review.functionName, 'FE');
  assert.equal(r.review.resultVar, 'PE');
});

test('extract：已补丁 registry（zh-CN 在 English 前）仍发现原始 English builders', () => {
  const zh = '{code:`zh-CN`,label:`简体中文`,translation:()=>x(()=>import(`./devin-zh-translation.js`),y([]),import.meta.url)}';
  const r = discoverLazyResourceBuilders(lazyHost(`${zh},{code:\`en\`,label:\`English\`},{code:\`ja\`}`));
  assert.equal(r.translation.functionName, 'MT');
  assert.equal(r.translation.resultVar, 'jT');
  assert.equal(r.review.functionName, 'FE');
  assert.equal(r.review.resultVar, 'PE');
});
