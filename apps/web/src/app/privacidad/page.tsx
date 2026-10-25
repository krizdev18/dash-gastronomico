import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacidad y cookies · Platón",
  description: "Qué datos trata Platón, para qué, con quién se comparten y qué cookies usa.",
};

// Versión inicial, a nombre de la marca. Cuando se formalice la empresa, hay que completar quién es
// el responsable (persona o sociedad, CUIT y domicilio) y que la revise un abogado.

const COOKIES = [
  {
    name: "platon_session",
    kind: "Cookie",
    what: "Mantiene iniciada tu sesión en el panel. Solo guarda un código; tu contraseña nunca.",
    lasts: "30 días o hasta que salís",
  },
  {
    name: "platon:carrito:<local>",
    kind: "Almacenamiento del navegador",
    what: "Guarda el pedido que estás armando en la carta de un local, para que no se pierda si recargás.",
    lasts: "Hasta que mandás el pedido o lo vaciás",
  },
  {
    name: "platon:cliente:<local>",
    kind: "Almacenamiento del navegador",
    what: "Recuerda tu nombre, teléfono y dirección para no escribirlos de nuevo en ese local.",
    lasts: "Hasta que borres los datos del navegador",
  },
  {
    name: "platon:tema",
    kind: "Almacenamiento del navegador",
    what: "Recuerda si elegiste el modo claro u oscuro.",
    lasts: "Hasta que lo cambies",
  },
  {
    name: "platon:cookies",
    kind: "Almacenamiento del navegador",
    what: "Recuerda que ya viste este aviso, para no mostrarlo otra vez.",
    lasts: "Hasta que borres los datos del navegador",
  },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="grid scroll-mt-24 gap-3">
      <h2 id={`${id}-titulo`} className="font-display text-3xl leading-tight">
        {title}
      </h2>
      <div className="grid gap-3 text-base leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

export default function PrivacidadPage() {
  const email = SITE.contact.email;
  const contacto = email ? (
    <a href={`mailto:${email}`} className="font-semibold text-foreground underline">
      {email}
    </a>
  ) : (
    "los canales de contacto que figuran al pie de este sitio"
  );

  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-3xl gap-12 px-4 py-14 sm:px-6">
        <header className="grid gap-3">
          <p className="text-sm font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Legal
          </p>
          <h1 className="font-display text-5xl leading-[0.95] sm:text-6xl">
            Privacidad <span className="text-primary-ink">y cookies.</span>
          </h1>
          <p className="text-lg text-muted-foreground">
            Qué datos usamos, para qué y qué podés hacer con ellos. Última actualización:{" "}
            {SITE.privacyUpdated}.
          </p>
        </header>

        <Section id="quienes-somos" title="Quiénes somos">
          <p>
            {SITE.name} es un servicio para locales gastronómicos: carta online, pedidos por
            WhatsApp, comanda y gestión del salón. Somos responsables de los datos de las personas
            que usan el panel. Para cualquier consulta sobre tus datos, escribinos a {contacto}.
          </p>
        </Section>

        <Section id="datos" title="Qué datos tratamos">
          <p>
            <strong>De quienes usan el panel</strong> (dueños, encargados y equipo de cada local):
            nombre, email, contraseña (guardada cifrada, nunca en texto), los datos del local que
            cargan (nombre, carta, horarios, logo, WhatsApp) y un registro de los intentos de
            ingreso, por seguridad.
          </p>
          <p>
            <strong>De los clientes de cada local</strong>: nombre, teléfono, dirección de entrega,
            los pedidos y los mensajes con el agente de WhatsApp. Estos datos son del local: los
            tratamos por cuenta y orden de cada local, solo para prestarle el servicio. El local es
            el responsable frente a sus clientes.
          </p>
          <p>
            <strong>Datos técnicos</strong>: las cookies y el almacenamiento del navegador que se
            detallan más abajo. No usamos herramientas de analítica ni de publicidad.
          </p>
        </Section>

        <Section id="para-que" title="Para qué los usamos">
          <ul className="grid list-disc gap-2 pl-5">
            <li>Tomar, ordenar y seguir los pedidos, y avisarle al cliente cómo va el suyo.</li>
            <li>
              Que el agente de WhatsApp pueda responder y armar pedidos con la carta del local.
            </li>
            <li>Mantener las cuentas seguras e impedir accesos indebidos.</li>
            <li>Dar soporte y mejorar el servicio.</li>
          </ul>
          <p>
            No vendemos datos ni los usamos para publicidad. Los clientes de un local no se
            comparten con otros locales.
          </p>
        </Section>

        <Section id="proveedores" title="Con quién los compartimos">
          <p>
            Solo con los proveedores que necesitamos para que el servicio funcione, y únicamente
            para eso: alojamiento del sitio y de la base de datos, el modelo de inteligencia
            artificial que usa el agente para entender y responder mensajes, y WhatsApp (Meta),
            cuando el local conecta su número. Algunos de estos proveedores están fuera de
            Argentina; trabajamos con servicios que ofrecen niveles de protección adecuados.
          </p>
          <p>
            También podemos entregar datos si lo exige una autoridad competente, de acuerdo con la
            ley.
          </p>
        </Section>

        <Section id="plazos" title="Cuánto tiempo los guardamos">
          <p>
            Mientras la cuenta del local esté activa. Si un local se da de baja, borramos sus datos
            y los de sus clientes, salvo lo que debamos conservar por obligaciones legales.
          </p>
        </Section>

        <Section id="derechos" title="Tus derechos">
          <p>
            Podés pedir acceso a tus datos, que los corrijamos, actualicemos o borremos, según la
            Ley 25.326 de Protección de los Datos Personales. Escribinos a {contacto}. Si sos
            cliente de un local, también podés pedírselo directamente al local.
          </p>
          <p>
            El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a
            los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se
            acredite un interés legítimo al efecto, conforme lo establecido en el artículo 14,
            inciso 3 de la Ley N° 25.326. La AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su
            carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las
            denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por
            incumplimiento de las normas vigentes en materia de protección de datos personales.
          </p>
        </Section>

        <Section id="seguridad" title="Cómo los cuidamos">
          <p>
            Las contraseñas se guardan cifradas, las sesiones usan códigos que no sirven fuera de tu
            navegador, todo viaja por conexiones seguras (HTTPS) y cada persona ve solo los locales
            a los que tiene acceso.
          </p>
        </Section>

        <Section id="cookies" title="Cookies y almacenamiento del navegador">
          <p>
            Usamos solo lo necesario para que el sitio funcione. No hay cookies de publicidad, de
            seguimiento ni de terceros.
          </p>
          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b text-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Nombre
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Para qué sirve
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Cuánto dura
                  </th>
                </tr>
              </thead>
              <tbody>
                {COOKIES.map((cookie) => (
                  <tr key={cookie.name} className="border-b last:border-0 align-top">
                    <td className="px-4 py-3">
                      <code className="font-mono text-foreground">{cookie.name}</code>
                      <span className="block text-xs">{cookie.kind}</span>
                    </td>
                    <td className="px-4 py-3">{cookie.what}</td>
                    <td className="px-4 py-3">{cookie.lasts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Podés borrarlas desde la configuración de tu navegador. Si lo hacés, se cierra tu sesión
            y se pierde el pedido que estabas armando.
          </p>
        </Section>

        <Section id="cambios" title="Cambios">
          <p>
            Si cambiamos esta política, actualizamos la fecha de arriba. Si el cambio es importante,
            se lo avisamos a los locales desde el panel.
          </p>
        </Section>
      </main>
      <SiteFooter />
    </>
  );
}
