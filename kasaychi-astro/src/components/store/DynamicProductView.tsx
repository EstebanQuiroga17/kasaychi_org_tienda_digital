import { useEffect, useState } from 'react';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import type { Product } from '../../types/store';
import { fetchLiveProductBySlug } from '../../services/productService';
import ProductDetailActions from './ProductDetailActions';

export default function DynamicProductView() {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('slug');
    if (!slug) {
      setError('No se especificó ningún producto.');
      setLoading(false);
      return;
    }

    fetchLiveProductBySlug(slug)
      .then((data) => {
        setProduct(data);
        document.title = `${data.name} | Tienda Kasaychi`;
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar la información del producto.'
        );
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 p-12 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-institutional-blue">
          Cargando ficha del producto...
        </p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="bg-white border border-stone-200 p-12 text-center max-w-xl mx-auto">
        <AlertCircle className="w-10 h-10 text-ancestral-gold mx-auto mb-4" />
        <h2 className="text-xl font-bold text-institutional-blue mb-2">
          Producto no disponible
        </h2>
        <p className="text-sm text-stone-600 font-serif mb-6">
          {error || 'No encontramos el producto solicitado.'}
        </p>
        <a
          href="/tienda/"
          className="inline-flex items-center gap-2 bg-ancestral-gold text-white px-6 py-3 text-xs font-bold uppercase tracking-widest hover:bg-institutional-blue transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a la Tienda
        </a>
      </div>
    );
  }

  const attributeEntries = Object.entries(product.attributes ?? {}).filter(
    ([, val]) => val !== null && val !== undefined && val !== ''
  );

  return (
    <div className="space-y-12">
      <ProductDetailActions product={product} />

      {attributeEntries.length > 0 && (
        <div className="bg-white border border-stone-200 p-8">
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-ancestral-gold block mb-2">
            Ficha Técnica y Atributos
          </span>
          <h2 className="text-2xl font-bold text-institutional-blue mb-6">
            Características del Producto
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {attributeEntries.map(([key, value]) => (
              <div key={key} className="bg-paper border border-stone-200 p-4">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                  {key.replace(/_/g, ' ')}
                </dt>
                <dd className="text-sm font-semibold text-institutional-blue">
                  {Array.isArray(value)
                    ? value.join(', ')
                    : typeof value === 'boolean'
                      ? value
                        ? 'Sí'
                        : 'No'
                      : String(value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
