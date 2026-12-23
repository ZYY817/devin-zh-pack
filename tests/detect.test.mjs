// host chunk 结构探测的自动化测试。
// 运行: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveHostExports } from '../src/detect/index.mjs';

test('detect：已补丁的 lazy registry（zh-CN 在 English 前）仍可解析导出别名', () => {
  const source = [
    'function ad(){return x()};',
    'nd=ql,rd=Ku,id=[{code:`zh-CN`,label:`简体中文`},{code:`en`,label:`English`},{code:`ja`}];',
    'function SB(){try{return localStorage.getItem(kB)||`zh-CN`}catch{return`en`}};',
    'function LC(){return store??SB()};',
    'function PL(e){try{localStorage.setItem(kB,e)}catch{}};',
    'export {ad as Bf,id as Vf,LC as L,PL as V};',
  ].join('');
  const r = resolveHostExports(source);
  assert.equal(r.initLocales, 'Bf');
  assert.equal(r.languageList, 'Vf');
  assert.equal(r.getLocale, 'L');
  assert.equal(r.persistLocale, 'V');
});

test('detect：legacy registry 中 English 不是第一项时仍可定位语言列表', () => {
  const source = 'x;gu=[{code:`zh-CN`,label:`简体中文`},{code:`en`,label:`English`}];export {gu as G};';
  const r = resolveHostExports(source);
  assert.equal(r.languageList, 'G');
});

test('detect：未补丁的 lazy registry（English 在第一项）仍可解析语言列表', () => {
  const source = 'nd=ql,rd=Ku,id=[{code:`en`,label:`English`},{code:`ja`}];export {id as Vf};';
  const r = resolveHostExports(source);
  assert.equal(r.languageList, 'Vf');
});
