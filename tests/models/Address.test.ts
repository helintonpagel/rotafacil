import assert from "node:assert/strict";
import { test } from "node:test";
import { Address } from "../../src/models/Address.js";

const input = {
  street: "Rua das Flores",
  number: "S/N",
  neighborhood: "Centro",
  city: "Porto Alegre",
};

test("aceita número textual e representa opcionais ausentes por null", () => {
  const address = Address.create(input);
  assert.equal(address.number, "S/N");
  assert.equal(address.complement, null);
  assert.equal(address.postalCode, null);
});

test("compara os valores normalizados de instâncias distintas", () => {
  const a = Address.create({
    ...input,
    street: " Rua das Flores ",
    complement: " ",
    postalCode: "01234-567",
  });
  const b = Address.create({ ...input, postalCode: "01234567" });
  assert.notEqual(a, b);
  assert.ok(a.equals(b));
  assert.equal(a.postalCode, "01234567");
});

test("cada campo participa da igualdade", () => {
  const a = Address.create(input);
  for (const change of [
    { street: "Rua B" },
    { number: "12A" },
    { neighborhood: "Sul" },
    { city: "Canoas" },
    { complement: "Sala 2" },
    { postalCode: "01234567" },
  ]) {
    assert.ok(!a.equals(Address.create({ ...input, ...change })));
  }
});

for (const field of ["street", "number", "neighborhood", "city"]) {
  test(`rejeita ${field} em branco`, () => {
    assert.throws(() => Address.create({ ...input, [field]: "  " }), TypeError);
  });
}

test("rejeita CEP malformado", () => {
  for (const postalCode of ["123", "1234-5678", "12345A678"]) {
    assert.throws(() => Address.create({ ...input, postalCode }), /CEP/);
  }
});

test("impede alteração em tempo de execução", () => {
  const address = Address.create(input);
  assert.equal(Reflect.set(address, "city", "Canoas"), false);
  assert.equal(address.city, input.city);
});
