import {
  areaRows,
  blocksClosing,
  deliveredOnClose,
  firstFreeCell,
  fitToColumns,
  inProgressForTable,
  nextTableName,
  nextTableStatus,
  statusAfterKitchen,
  statusAfterOrder,
  tableBill,
  tableNeedsAttention,
} from "./tables.js";

describe("recorrido de una mesa", () => {
  it("sigue el orden de siempre y termina en cerrar", () => {
    expect(nextTableStatus("SEATED")).toBe("ATTENDED");
    expect(nextTableStatus("ATTENDED")).toBe("ORDERED");
    expect(nextTableStatus("ORDERED")).toBe("SERVED");
    expect(nextTableStatus("SERVED")).toBe("BILL_REQUESTED");
    expect(nextTableStatus("BILL_REQUESTED")).toBeNull();
  });

  it("un pedido nuevo la deja en 'Pidió', aunque ya estuvieran comiendo", () => {
    expect(statusAfterOrder()).toBe("ORDERED");
  });

  it("pasa a 'Comiendo' cuando la cocina entregó todo lo que esperaban", () => {
    expect(statusAfterKitchen("ORDERED", 0)).toBe("SERVED");
    // Todavía queda un pedido en curso: siguen esperando.
    expect(statusAfterKitchen("ORDERED", 1)).toBeNull();
    // Si ya habían pedido la cuenta, no se toca.
    expect(statusAfterKitchen("BILL_REQUESTED", 0)).toBeNull();
  });
});

describe("cierre y cuenta", () => {
  it("lo que está en la cocina impide cerrar; lo listo se da por entregado", () => {
    expect(blocksClosing("RECEIVED")).toBe(true);
    expect(blocksClosing("PREPARING")).toBe(true);
    expect(blocksClosing("READY")).toBe(false);
    expect(deliveredOnClose("READY")).toBe(true);
    expect(deliveredOnClose("DELIVERED")).toBe(false);
  });

  it("en curso para la mesa: en la cocina o listo para llevar", () => {
    expect(inProgressForTable("ACCEPTED")).toBe(true);
    expect(inProgressForTable("READY")).toBe(true);
    expect(inProgressForTable("DELIVERED")).toBe(false);
    expect(inProgressForTable("CANCELLED")).toBe(false);
  });

  it("la cuenta suma todo menos lo rechazado y lo cancelado", () => {
    expect(
      tableBill([
        { status: "DELIVERED", total: "12500.50" },
        { status: "READY", total: 3000 },
        { status: "CANCELLED", total: 9999 },
        { status: "REJECTED", total: "100" },
      ]),
    ).toBe(1_550_050);
  });

  it("sin atender o esperando la cuenta, después de 5 minutos es urgente", () => {
    expect(tableNeedsAttention("SEATED", 4)).toBe(false);
    expect(tableNeedsAttention("SEATED", 5)).toBe(true);
    expect(tableNeedsAttention("BILL_REQUESTED", 7)).toBe(true);
    // Comiendo hace rato no es urgente.
    expect(tableNeedsAttention("SERVED", 40)).toBe(false);
  });
});

describe("lugar en la cuadrícula", () => {
  it("la mesa nueva va a la primera celda libre, fila por fila", () => {
    expect(firstFreeCell([], 3)).toEqual({ x: 0, y: 0 });
    expect(
      firstFreeCell(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 2, y: 0 },
          { x: 1, y: 1 },
        ],
        3,
      ),
    ).toEqual({ x: 0, y: 1 });
  });

  it("las filas llegan hasta la última mesa", () => {
    expect(areaRows([])).toBe(1);
    expect(
      areaRows([
        { x: 0, y: 0 },
        { x: 2, y: 3 },
      ]),
    ).toBe(4);
  });

  it("al angostar el sector, las mesas que quedan afuera se reubican sin pisar otras", () => {
    const tables = [
      { id: "a", x: 0, y: 0 },
      { id: "b", x: 3, y: 0 },
      { id: "c", x: 5, y: 1 },
    ];
    expect(fitToColumns(tables, 2)).toEqual([
      { id: "b", x: 1, y: 0 },
      { id: "c", x: 0, y: 1 },
    ]);
    expect(fitToColumns(tables, 6)).toEqual([]);
  });

  it("la mesa nueva toma el número que sigue", () => {
    expect(nextTableName([])).toBe("1");
    expect(nextTableName(["1", "2", "10", "Barra"])).toBe("11");
  });
});
