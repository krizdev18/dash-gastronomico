import {
  allowedTransitions,
  boardColumn,
  canTransition,
  isFinal,
  pathToColumn,
  reachableColumns,
} from "./order-status.js";

describe("transiciones de estado", () => {
  it("un pedido nuevo se acepta o se rechaza", () => {
    expect(allowedTransitions({ status: "RECEIVED", type: "DELIVERY" })).toEqual([
      "ACCEPTED",
      "REJECTED",
    ]);
  });

  it("avanza en orden: aceptado → en preparación → listo", () => {
    expect(canTransition({ status: "ACCEPTED", type: "TAKEAWAY" }, "PREPARING")).toBe(true);
    expect(canTransition({ status: "PREPARING", type: "TAKEAWAY" }, "READY")).toBe(true);
    // No se saltean pasos.
    expect(canTransition({ status: "RECEIVED", type: "TAKEAWAY" }, "READY")).toBe(false);
    expect(canTransition({ status: "ACCEPTED", type: "TAKEAWAY" }, "DELIVERED")).toBe(false);
  });

  it("desde listo, el delivery sale en camino y el retiro se entrega directo", () => {
    expect(allowedTransitions({ status: "READY", type: "DELIVERY" })).toEqual([
      "ON_THE_WAY",
      "CANCELLED",
    ]);
    expect(allowedTransitions({ status: "READY", type: "TAKEAWAY" })).toEqual([
      "DELIVERED",
      "CANCELLED",
    ]);
    expect(allowedTransitions({ status: "READY", type: "DINE_IN" })).toEqual([
      "DELIVERED",
      "CANCELLED",
    ]);
  });

  it("se puede cancelar en cualquier momento antes de entregar", () => {
    for (const status of ["ACCEPTED", "PREPARING", "READY", "ON_THE_WAY"] as const) {
      expect(canTransition({ status, type: "DELIVERY" }, "CANCELLED")).toBe(true);
    }
    expect(canTransition({ status: "DELIVERED", type: "DELIVERY" }, "CANCELLED")).toBe(false);
  });

  it("entregado, rechazado y cancelado son finales", () => {
    for (const status of ["DELIVERED", "REJECTED", "CANCELLED"] as const) {
      expect(isFinal(status)).toBe(true);
      expect(allowedTransitions({ status, type: "DELIVERY" })).toEqual([]);
    }
    expect(isFinal("PREPARING")).toBe(false);
  });
});

describe("columnas del tablero", () => {
  it("agrupa los estados en las 5 columnas y oculta los rechazados y cancelados", () => {
    expect(boardColumn("RECEIVED")).toBe("pending");
    expect(boardColumn("ACCEPTED")).toBe("preparing");
    expect(boardColumn("PREPARING")).toBe("preparing");
    expect(boardColumn("READY")).toBe("ready");
    expect(boardColumn("ON_THE_WAY")).toBe("on_the_way");
    expect(boardColumn("DELIVERED")).toBe("delivered");
    expect(boardColumn("REJECTED")).toBeNull();
    expect(boardColumn("CANCELLED")).toBeNull();
  });
});

describe("arrastrar entre columnas", () => {
  it("soltar un pedido nuevo en preparación lo acepta y lo empieza a preparar", () => {
    expect(pathToColumn({ status: "RECEIVED", type: "DELIVERY" }, "preparing")).toEqual([
      "ACCEPTED",
      "PREPARING",
    ]);
    // Uno ya aceptado (por ejemplo, por el agente) solo pasa a en preparación.
    expect(pathToColumn({ status: "ACCEPTED", type: "DELIVERY" }, "preparing")).toEqual([
      "PREPARING",
    ]);
  });

  it("puede saltear columnas y registra cada paso", () => {
    expect(pathToColumn({ status: "PREPARING", type: "DELIVERY" }, "delivered")).toEqual([
      "READY",
      "ON_THE_WAY",
      "DELIVERED",
    ]);
    expect(pathToColumn({ status: "RECEIVED", type: "TAKEAWAY" }, "delivered")).toEqual([
      "ACCEPTED",
      "PREPARING",
      "READY",
      "DELIVERED",
    ]);
  });

  it("no vuelve atrás, no se queda en el lugar y un retiro no va En camino", () => {
    expect(pathToColumn({ status: "READY", type: "DELIVERY" }, "preparing")).toBeNull();
    expect(pathToColumn({ status: "PREPARING", type: "DELIVERY" }, "preparing")).toBeNull();
    expect(pathToColumn({ status: "READY", type: "TAKEAWAY" }, "on_the_way")).toBeNull();
    expect(pathToColumn({ status: "DELIVERED", type: "DELIVERY" }, "delivered")).toBeNull();
  });

  it("indica a qué columnas se puede llevar cada pedido", () => {
    expect(reachableColumns({ status: "RECEIVED", type: "DELIVERY" })).toEqual([
      "preparing",
      "ready",
      "on_the_way",
      "delivered",
    ]);
    expect(reachableColumns({ status: "READY", type: "TAKEAWAY" })).toEqual(["delivered"]);
    expect(reachableColumns({ status: "DELIVERED", type: "TAKEAWAY" })).toEqual([]);
  });
});
