import { Suspense } from "react";
import { deleteProduct, updateProduct } from "@/app/panel/actions";
import { BackToCarta } from "@/components/panel/back-to-carta";
import { PageHeader } from "@/components/panel/page-header";
import { ProductForm } from "@/components/panel/product-form";
import { SubmitButton } from "@/components/panel/submit-button";
import { apiGet } from "@/lib/api";
import type { Category, OptionGroup, Product } from "@/lib/types";

export default function EditProductPage({
  params,
}: PageProps<"/panel/[localId]/carta/[productId]">) {
  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <Suspense>
          <BackToCarta params={params} />
        </Suspense>
        <PageHeader eyebrow="Carta" title="Editar" accent="producto." />
      </div>
      <Suspense fallback={<div className="h-96 max-w-2xl animate-pulse rounded-3xl bg-muted" />}>
        <EditProduct params={params} />
      </Suspense>
    </div>
  );
}

async function EditProduct({
  params,
}: {
  params: Promise<{ localId: string; productId: string }>;
}) {
  const { localId, productId } = await params;
  const [product, categories, optionGroups] = await Promise.all([
    apiGet<Product>(`/locals/${localId}/products/${productId}`),
    apiGet<Category[]>(`/locals/${localId}/categories`),
    apiGet<OptionGroup[]>(`/locals/${localId}/option-groups`),
  ]);
  return (
    <>
      {/* Next conserva las páginas visitadas (Activity). La key rearma el formulario si el producto
          cambió desde otro lado (por ejemplo, "Marcar agotado" en la carta), para no editar datos viejos. */}
      <ProductForm
        key={JSON.stringify(product)}
        action={updateProduct.bind(null, localId, productId)}
        categories={categories}
        optionGroups={optionGroups}
        product={product}
        submitLabel="Guardar cambios"
      />
      <section className="flex max-w-2xl flex-wrap items-center justify-between gap-4 rounded-3xl border border-destructive/30 bg-destructive/5 p-6">
        <div>
          <h2 className="font-medium">Borrar producto</h2>
          <p className="text-sm text-muted-foreground">
            Sale de la carta. Los pedidos ya hechos no cambian.
          </p>
        </div>
        <form action={deleteProduct.bind(null, localId, productId)}>
          <SubmitButton variant="destructive" confirm={`¿Borrar "${product.name}"?`}>
            Borrar producto
          </SubmitButton>
        </form>
      </section>
    </>
  );
}
