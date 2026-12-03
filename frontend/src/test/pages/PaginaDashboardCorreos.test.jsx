import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { CorreosPage } from "../../features/correos";
import { obtenerFuentesPorUsuario } from "../../services/fuenteServicio";
import {
  consultarCorreosDeFuente,
  consultarCorreosDeFuentes,
} from "../../features/correos/services/correosService";
import { listarMovimientos } from "../../features/contabilidad/services/movimientosService";

const gmailMock = vi.hoisted(() => ({
  gmailConectado: true,
  cuentaGmail: "cuenta@ejemplo.test",
  cuentasGmail: [{ id: 12, email: "cuenta@ejemplo.test" }],
  cuentaSeleccionadaId: 12,
  conexionCargando: false,
  seleccionarCuentaGmail: vi.fn(),
  desconectarGmail: vi.fn(),
  recargarCuentasGmail: vi.fn(),
}));

vi.mock("../../context/UsuarioActivoContext", () => ({
  useUsuarioActivo: () => ({ usuario: { idUsuario: "usuario-prueba" } }),
}));

vi.mock("../../context/GmailContext", () => ({
  useGmail: () => gmailMock,
}));

vi.mock("../../services/fuenteServicio", () => ({
  actualizarFuente: vi.fn(),
  obtenerFuentesPorUsuario: vi.fn(),
  crearFuente: vi.fn(),
}));

vi.mock("../../features/correos/services/correosService", () => ({
  consultarCorreosDeFuente: vi.fn(),
  consultarCorreosDeFuentes: vi.fn(),
}));

vi.mock("../../features/contabilidad/services/movimientosService", () => ({
  listarMovimientos: vi.fn(),
  guardarCorreoPorRevisar: vi.fn(),
  listarCorreosImportados: vi.fn(),
}));

const FUENTE = {
  idFuente: "fuente-1",
  tipo: "CORREO",
  contenido: "finanzas@ejemplo.test",
  estado: true,
};
const CORREO = {
  id: "mensaje-1",
  asunto: "Factura de servicio",
  remitente: "Proveedor <proveedor@ejemplo.test>",
  fecha: "2026-10-29T10:00:00Z",
  destinatario: "Finanzas <finanzas@ejemplo.test>",
  fragmento: "Tu factura está disponible.",
  esImportante: true,
  esContable: true,
  esEntretenimiento: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  gmailMock.gmailConectado = true;
  gmailMock.cuentaGmail = "cuenta@ejemplo.test";
  gmailMock.cuentasGmail = [
    { id: 12, email: "cuenta@ejemplo.test" },
    { id: 15, email: "personal@ejemplo.test" },
  ];
  gmailMock.cuentaSeleccionadaId = 12;
  gmailMock.conexionCargando = false;
  obtenerFuentesPorUsuario.mockResolvedValue([FUENTE]);
  listarMovimientos.mockResolvedValue([]);
  consultarCorreosDeFuente.mockResolvedValue([CORREO]);
  consultarCorreosDeFuentes.mockImplementation(async (_cuentaId, fuentes) =>
    fuentes.map((fuente) => [fuente.idFuente, [CORREO]]),
  );
});

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/dashboard/correos");
});

function renderPagina() {
  return render(
    <MemoryRouter initialEntries={["/dashboard/correos"]}>
      <CorreosPage />
    </MemoryRouter>,
  );
}

describe("PaginaDashboardCorreos", () => {
  it("muestra fuentes en tarjetas, oculta el selector y abre las consultas en su modal", async () => {
    const user = userEvent.setup();
    renderPagina();

    expect(await screen.findByText(FUENTE.contenido)).toBeInTheDocument();
    expect(obtenerFuentesPorUsuario).toHaveBeenCalledWith("usuario-prueba");
    expect(
      screen.queryByLabelText("Cuenta Gmail para consultar"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Consulta automática desde cuenta@ejemplo.test/),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: `Ver correos de ${FUENTE.contenido}`,
      }),
    );
    expect(await screen.findByText("Factura de servicio")).toBeInTheDocument();
    expect(screen.getByText("Tu factura está disponible.")).toBeInTheDocument();
    expect(consultarCorreosDeFuentes).toHaveBeenCalledWith(
      12,
      expect.arrayContaining([expect.objectContaining(FUENTE)]),
    );
    const dialog = screen.getByRole("dialog", {
      name: `Correos de ${FUENTE.contenido}`,
    });
    expect(
      within(dialog).queryByRole("group", {
        name: "Filtrar correos contables por tipo de movimiento",
      }),
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /Contables/ }));
    expect(
      within(dialog).getByRole("group", {
        name: "Filtrar correos contables por tipo de movimiento",
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Factura de servicio")).toBeInTheDocument();
  });

  it("muestra los subfiltros Gastos, Ingresos, Por revisar y Ahorros solo al filtrar por Contables", async () => {
    const correosContables = [
      {
        ...CORREO,
        id: "msg-gasto",
        asunto: "Compra en supermercado",
        fragmento: "Pagaste $50.000",
        esContable: true,
      },
      {
        ...CORREO,
        id: "msg-ingreso",
        asunto: "Pago de nómina",
        fragmento: "Recibiste un abono",
        esContable: true,
      },
      {
        ...CORREO,
        id: "msg-revisar",
        asunto: "Movimiento pendiente",
        fragmento: "Transacción por clasificar",
        esContable: true,
      },
      {
        ...CORREO,
        id: "msg-ahorro",
        asunto: "Transferencia a bolsillo",
        fragmento: "Aporte mensual",
        esContable: false,
      },
    ];
    listarMovimientos.mockResolvedValue([
      {
        idMovimiento: "mov-1",
        origenTipo: "GMAIL",
        origenId: "12:msg-gasto",
        tipo: "GASTO",
        estadoRevision: "CONFIRMADO",
      },
      {
        idMovimiento: "mov-2",
        origenTipo: "GMAIL",
        origenId: "12:msg-ingreso",
        tipo: "INGRESO",
        estadoRevision: "CONFIRMADO",
      },
      {
        idMovimiento: "mov-3",
        origenTipo: "GMAIL",
        origenId: "12:msg-revisar",
        tipo: "GASTO",
        estadoRevision: "POR_REVISAR",
      },
      {
        idMovimiento: "mov-4",
        origenTipo: "GMAIL",
        origenId: "12:msg-ahorro",
        tipo: "AHORRO",
        estadoRevision: "CONFIRMADO",
      },
    ]);
    consultarCorreosDeFuentes.mockImplementation(async (_cuentaId, fuentes) =>
      fuentes.map((fuente) => [fuente.idFuente, correosContables]),
    );

    const user = userEvent.setup();
    renderPagina();
    await user.click(
      await screen.findByRole("button", {
        name: `Ver correos de ${FUENTE.contenido}`,
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: `Correos de ${FUENTE.contenido}`,
    });
    expect(
      within(dialog).queryByRole("group", {
        name: "Filtrar correos contables por tipo de movimiento",
      }),
    ).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /Contables/ }));

    const barraTipos = within(dialog).getByRole("group", {
      name: "Filtrar correos contables por tipo de movimiento",
    });
    expect(
      within(barraTipos).getByRole("button", { name: /Todos\s*4/ }),
    ).toBeInTheDocument();
    expect(
      within(barraTipos).getByRole("button", { name: /Gastos\s*1/ }),
    ).toBeInTheDocument();
    expect(
      within(barraTipos).getByRole("button", { name: /Ingresos\s*1/ }),
    ).toBeInTheDocument();
    expect(
      within(barraTipos).getByRole("button", { name: /Por revisar\s*1/ }),
    ).toBeInTheDocument();
    expect(
      within(barraTipos).getByRole("button", { name: /Ahorros\s*1/ }),
    ).toBeInTheDocument();

    await user.click(
      within(barraTipos).getByRole("button", { name: /Por revisar/ }),
    );
    expect(
      within(dialog).getByText("Movimiento pendiente"),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText("Compra en supermercado"),
    ).not.toBeInTheDocument();

    await user.click(within(barraTipos).getByRole("button", { name: /Ahorros/ }));
    expect(
      within(dialog).getByText("Transferencia a bolsillo"),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText("Movimiento pendiente"),
    ).not.toBeInTheDocument();

    const barraCategorias = within(dialog).getByRole("group", {
      name: "Filtrar correos por categoría",
    });
    await user.click(
      within(barraCategorias).getByRole("button", { name: /^Todos/ }),
    );
    expect(
      within(dialog).queryByRole("group", {
        name: "Filtrar correos contables por tipo de movimiento",
      }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByText("Compra en supermercado"),
    ).toBeInTheDocument();
  });

  it("muestra las cuentas conectadas como tarjetas consultables, sin barra de selección", async () => {
    renderPagina();
    expect(
      await screen.findByRole("button", {
        name: "Ver correos de cuenta@ejemplo.test",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Ver correos de personal@ejemplo.test",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("consulta las fuentes en lote y muestra los mensajes de la dirección seleccionada", async () => {
    const otraFuente = {
      idFuente: "fuente-2",
      tipo: "CORREO",
      contenido: "personal@ejemplo.test",
      estado: true,
    };
    const correoPersonal = {
      ...CORREO,
      id: "mensaje-personal",
      asunto: "Plan de entretenimiento",
      destinatario: "personal@ejemplo.test",
      esContable: false,
      esEntretenimiento: true,
    };
    obtenerFuentesPorUsuario.mockResolvedValue([FUENTE, otraFuente]);
    gmailMock.cuentasGmail = [{ id: 12, email: "cuenta@ejemplo.test" }];
    consultarCorreosDeFuente.mockResolvedValue([correoPersonal]);
    consultarCorreosDeFuentes.mockImplementation(async (_cuentaId, fuentes) =>
      fuentes.map((fuente) => [
        fuente.idFuente,
        fuente.idFuente === otraFuente.idFuente ? [correoPersonal] : [CORREO],
      ]),
    );
    renderPagina();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", {
        name: `Ver correos de ${otraFuente.contenido}`,
      }),
    );

    expect(consultarCorreosDeFuentes).toHaveBeenCalledWith(
      12,
      expect.arrayContaining([expect.objectContaining(otraFuente)]),
    );
    const dialog = screen.getByRole("dialog", {
      name: `Correos de ${otraFuente.contenido}`,
    });
    expect(
      await within(dialog).findByText("Plan de entretenimiento"),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText("Factura de servicio"),
    ).not.toBeInTheDocument();
  });

  it("muestra el estado vacío cuando el usuario no registró fuentes", async () => {
    obtenerFuentesPorUsuario.mockResolvedValue([]);
    gmailMock.cuentasGmail = [];
    renderPagina();
    expect(
      await screen.findByText(
        /registra una fuente de correo para consultar mensajes/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Cuenta Gmail para consultar"),
    ).not.toBeInTheDocument();
  });

  it("muestra errores de carga de fuentes", async () => {
    obtenerFuentesPorUsuario.mockRejectedValue(new Error("Error de fuentes"));
    renderPagina();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error de fuentes",
    );
  });

  it("mantiene inactiva una fuente hasta que se active desde Configuración", async () => {
    obtenerFuentesPorUsuario.mockResolvedValue([{ ...FUENTE, estado: false }]);
    gmailMock.cuentasGmail = [];
    renderPagina();
    const card = await screen.findByRole("button", {
      name: `Ver correos de ${FUENTE.contenido}`,
    });
    expect(card).toBeEnabled();
    await userEvent.click(card);
    expect(
      await screen.findByText(/Esta dirección está registrada, pero inactiva/),
    ).toBeInTheDocument();
    expect(consultarCorreosDeFuente).not.toHaveBeenCalled();
  });
});
