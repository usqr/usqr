import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CV_VARIANTS, cvUrl, isCvPdfPath } from '../scripts/cv-pdf-render.mjs';

test('cvUrl points at the print CV under the base path', () => {
  assert.equal(cvUrl('http://localhost:4321', '/usqr'), 'http://localhost:4321/usqr/cv/');
  assert.equal(cvUrl('http://localhost:4321', '/usqr/'), 'http://localhost:4321/usqr/cv/');
  assert.equal(cvUrl('http://localhost:8080', '/'), 'http://localhost:8080/cv/');
  assert.equal(cvUrl('https://localhost:4321', '/usqr/'), 'https://localhost:4321/usqr/cv/');
  assert.equal(cvUrl('http://localhost:4321', '/usqr', 'cv/ux/'), 'http://localhost:4321/usqr/cv/ux/');
});

test('isCvPdfPath returns the variant of each PDF', () => {
  for (const v of CV_VARIANTS) assert.equal(isCvPdfPath(`/usqr/${v.pdf}`, '/usqr/'), v);
});

test('each CV variant has its own id, page, and PDF, and a headline and all areas', () => {
  for (const key of ['id', 'path', 'pdf', 'title']) assert.equal(new Set(CV_VARIANTS.map((v) => v[key])).size, CV_VARIANTS.length, key);
  for (const v of CV_VARIANTS) {
    assert.match(v.pdf, /^Datkowski_Lukasz_CV[\w]*\.pdf$/);
    assert.ok(v.headline.length > 0, v.id);
    assert.deepEqual([...v.areas].sort(), ['ds', 'frontend', 'ux'], v.id);
  }
});

test('isCvPdfPath matches only <base>/Datkowski_Lukasz_CV.pdf', () => {
  assert.ok(isCvPdfPath('/usqr/Datkowski_Lukasz_CV.pdf', '/usqr/'));
  assert.ok(isCvPdfPath('/usqr/Datkowski_Lukasz_CV.pdf?x=1', '/usqr'));
  assert.ok(isCvPdfPath('/Datkowski_Lukasz_CV.pdf', '/'));
  assert.ok(!isCvPdfPath('/usqr/blog/Datkowski_Lukasz_CV.pdf', '/usqr/'));
  assert.ok(!isCvPdfPath('/Datkowski_Lukasz_CV.pdf', '/usqr/'));
  assert.ok(!isCvPdfPath('/usqr/cv.pdf', '/usqr/'));
  assert.ok(!isCvPdfPath(undefined, '/usqr/'));
});
