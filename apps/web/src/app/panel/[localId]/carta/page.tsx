import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { createCategory, deleteCategory, setProductAvailable } from "@/app/panel/actions";
import { ActionForm } from "@/components/panel/action-form";
import { CategoryHeader } from "@/components/panel/category-header";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { PageHeader, StatTile } from "@/components/panel/page-header";
import { SubmitButton } from "@/components/panel/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet } from "@/lib/api";
import { formatMoney } from "@/lib/menu-format";
import type { Category, Product } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function CartaPage({ params }: PageProps<"/panel/[localId]/carta">) {
  return (
    <div className="grid gap-10">
      <Suspense fallback={<CartaSkeleton />}>
        <Carta params={params} />
      </Suspense>
    </div>
  );
}

function CartaSkeleton() {
  return (
    <div className="grid gap-6" aria-busy>
      <div className="h-24 w-80 animate-pulse rounded-2xl bg-muted" />
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <p className="text-muted-foreground">Cargando la carta…</p>
    </div>
  );
}

async function Carta({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const [categories, products] = await Promise.all([
    apiGet<Category[]>(`/locals/${localId}/categories`),
    apiGet<Product[]>(`/locals/${localId}/products`),
  ]);

  const sections = [
    ...categories.map((category) => ({
      category,
      products: products.filter((product) => product.categoryId === category.id),
    })),
    { category: null, products: products.filter((product) => !product.categoryId) },
  ].filter((section) => section.category || section.products.length > 0);

  const soldOut = products.filter((product) => !product.available || product.stock === 0).length;

  return (
    <>
      <PageHeader
        eyebrow="Carta"
        title="Tu carta,"
        accent="en vivo."
        description="Lo que cambies acá se ve al instante en la carta online y en lo que responde el agente."
        actions={
          <Link
            href={`/panel/${localId}/carta/nuevo`}
            className={cn(buttonVariants({ size: "lg" }), "h-10 px-4")}
          >
            <Plus aria-hidden />
            Nuevo producto
          </Link>
        }
      />

      <section aria-label="Resumen" className="grid grid-cols-3 gap-2 sm:gap-4">
        <StatTile label="Productos" value={products.length} />
        <StatTile label="Disponibles" value={products.length - soldOut} tone="success" />
        <StatTile label="Agotados" value={soldOut} tone={soldOut > 0 ? "destructive" : "default"} />
      </section>

      <ActionForm
        aria-label="Nueva categoría"
        action={createCategory.bind(null, localId)}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed p-4"
      >
        <span className="text-sm text-muted-foreground">Sumá una sección a la carta:</span>
        <Input
          name="name"
          placeholder="Ej. Promos, Pastas, Postres"
          aria-label="Nombre de la nueva categoría"
          required
          className="h-9 w-64"
        />
        <SubmitButton variant="outline" className="h-9">
          Agregar categoría
        </SubmitButton>
      </ActionForm>

      {sections.length === 0 && (
        <p className="text-muted-foreground">La carta está vacía. Empezá creando una categoría.</p>
      )}

      {sections.map(({ category, products }) => (
        <section
          key={category?.id ?? "sin-categoria"}
          aria-label={`Categoría ${category?.name ?? "sin categoría"}`}
          className="grid gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            {category ? (
              <>
                <div className="flex items-center gap-3">
                  <CategoryHeader name={category.name} localId={localId} categoryId={category.id} />
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                    {products.length} {products.length === 1 ? "producto" : "productos"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Link
                    href={`/panel/${localId}/carta/nuevo?categoryId=${category.id}`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                  >
                    <Plus aria-hidden />
                    Agregar acá
                  </Link>
                  <form action={deleteCategory}>
                    <HiddenFields values={{ localId, categoryId: category.id }} />
                    <SubmitButton
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive"
                      confirm={`¿Borrar la categoría "${category.name}"? Sus productos quedan sin categoría.`}
                    >
                      Borrar categoría
                    </SubmitButton>
                  </form>
                </div>
              </>
            ) : (
              <h2 className="font-display text-3xl text-muted-foreground">Sin categoría</h2>
            )}
          </div>

          {products.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin productos todavía.</p>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {products.map((product) => (
                <ProductCard key={product.id} localId={localId} product={product} />
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}

function ProductCard({ localId, product }: { localId: string; product: Product }) {
  const outOfStock = product.stock === 0;
  const orderable = product.available && !outOfStock;
  return (
    <li
      className={cn(
        "group relative flex gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary",
        !orderable && "bg-muted/60",
      )}
    >
      <ProductThumb product={product} dimmed={!orderable} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={cn("font-medium", !orderable && "text-muted-foreground")}>
              {product.name}
            </p>
            {product.description && (
              <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
            )}
          </div>
          <span className="font-display text-2xl leading-none whitespace-nowrap text-primary-ink">
            {formatMoney(product.price)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <StatusPill product={product} />
          {product.stock !== null && !outOfStock && (
            <span className="rounded-full border px-2 py-0.5 text-muted-foreground">
              Stock: {product.stock}
            </span>
          )}
          {product.optionGroups.map((group) => (
            <span
              key={group.id}
              className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
            >
              {group.name}
            </span>
          ))}
        </div>

        <div className="mt-auto flex items-center justify-end gap-1 pt-1">
          <form action={setProductAvailable}>
            <HiddenFields
              values={{ localId, productId: product.id, available: !product.available }}
            />
            <SubmitButton variant="outline" size="sm">
              {product.available ? "Marcar agotado" : "Marcar disponible"}
            </SubmitButton>
          </form>
          <Link
            href={`/panel/${localId}/carta/${product.id}`}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Editar
          </Link>
        </div>
      </div>
    </li>
  );
}

function StatusPill({ product }: { product: Product }) {
  if (!product.available) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-2 py-0.5 font-medium text-destructive">
        <span aria-hidden className="size-1.5 rounded-full bg-destructive" />
        Agotado
      </span>
    );
  }
  if (product.stock === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-2 py-0.5 font-medium text-destructive">
        <span aria-hidden className="size-1.5 rounded-full bg-destructive" />
        Sin stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2 py-0.5 font-medium text-success">
      <span aria-hidden className="size-1.5 rounded-full bg-success" />
      Disponible
    </span>
  );
}

/** Foto del producto o, si no tiene, su inicial sobre un degradé cálido. */
function ProductThumb({ product, dimmed }: { product: Product; dimmed: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        "relative size-20 shrink-0 overflow-hidden rounded-xl bg-accent",
        dimmed && "opacity-50 grayscale",
      )}
    >
      {product.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- las URLs las carga cada local, no hay dominios fijos para next/image
        <img src={product.imageUrl} alt="" className="size-full object-cover" />
      ) : (
        <span className="grid size-full place-items-center font-display text-4xl text-primary-ink">
          {product.name.charAt(0)}
        </span>
      )}
    </div>
  );
}
