import assert from "node:assert/strict";
import { test } from "node:test";
import { Customer } from "../../src/models/Customer.js";

const input = {
  id: 1,
  name: "Ana Paula",
  email: "ana@example.com",
};

test("reconstitui cliente normalizando espaços no nome e minúsculas no e-mail", () => {
  const customer = Customer.reconstitute({
    id: 7,
    name: "  Ana Paula  ",
    email: "  ANA.PAULA@Example.COM  ",
  });

  assert.equal(customer.id, 7);
  assert.equal(customer.name, "Ana Paula");
  assert.equal(customer.email, "ana.paula@example.com");
});

test("rejeita identificador inválido", () => {
  for (const id of [0, -1, 1.5, Infinity]) {
    assert.throws(() => Customer.reconstitute({ ...input, id }), RangeError);
  }

  assert.throws(() => Customer.reconstitute({ ...input, id: NaN }), TypeError);
});

test("rejeita nome em branco", () => {
  for (const name of ["", "   "]) {
    assert.throws(() => Customer.reconstitute({ ...input, name }), TypeError);
  }
});

test("rejeita e-mail ausente ou malformado", () => {
  for (const email of ["", "   ", "ana", "ana@", "@example.com", "ana@example", "ana silva@example.com"]) {
    assert.throws(() => Customer.reconstitute({ ...input, email }), TypeError);
  }
});

test("impede alteração em tempo de execução", () => {
  const customer = Customer.reconstitute(input);

  assert.equal(Reflect.set(customer, "name", "Outro Nome"), false);
  assert.equal(customer.name, input.name);
});
