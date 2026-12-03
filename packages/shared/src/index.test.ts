import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import {
  generateVerificationCode,
  validateCustomer,
  calcTotal,
  NEXT_STATUS,
  ORDER_STATUSES,
  isOrderStatus,
  onlyDigits,
} from './index.ts';

const rnd = (a: Uint32Array) => webcrypto.getRandomValues(a as Uint32Array<ArrayBuffer>) as Uint32Array;

test('código tem sempre 4 dígitos numéricos', () => {
  for (let i = 0; i < 2000; i++) {
    assert.match(generateVerificationCode(rnd), /^[0-9]{4}$/);
  }
});

test('código não é constante (aleatório)', () => {
  const set = new Set(Array.from({ length: 200 }, () => generateVerificationCode(rnd)));
  assert.ok(set.size > 100);
});

test('código rejeita valores enviesados', () => {
  const values = [0xffffffff, 0xfffffffe, 1234];
  let i = 0;
  const fake = (a: Uint32Array) => {
    a[0] = values[i++];
    return a;
  };
  assert.equal(generateVerificationCode(fake), '1234');
});

test('as 4 fases seguem a ordem correta', () => {
  assert.deepEqual([...ORDER_STATUSES], ['aguardando_confirmacao', 'preparando', 'enviado', 'entregue']);
  assert.equal(NEXT_STATUS.aguardando_confirmacao, 'preparando');
  assert.equal(NEXT_STATUS.preparando, 'enviado');
  assert.equal(NEXT_STATUS.enviado, 'entregue');
  assert.equal(NEXT_STATUS.entregue, null);
  assert.ok(isOrderStatus('enviado'));
  assert.ok(!isOrderStatus('hackeado'));
});

test('validação do cliente', () => {
  assert.deepEqual(
    validateCustomer({ name: 'Maria da Silva', phone: '(11) 91234-5678', address: 'Rua A, 10, Centro' }),
    {},
  );
  const errors = validateCustomer({ name: 'Al', phone: '123', address: 'x' });
  assert.ok(errors.name && errors.phone && errors.address);
});

test('total sem erro de arredondamento', () => {
  assert.equal(calcTotal([{ price: 0.1, quantity: 3 }, { price: 28.9, quantity: 1 }]), 29.2);
  assert.equal(onlyDigits('(11) 9-1234'), '1191234');
});
