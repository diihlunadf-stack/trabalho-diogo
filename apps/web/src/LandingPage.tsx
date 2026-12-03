interface Props {
  onEnter: () => void;
}

export default function LandingPage({ onEnter }: Props) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="careem-header text-white shadow-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="CompraFácil 60+" className="h-12 w-auto rounded-2xl bg-white px-2.5 py-1 shadow" />
            <span className="text-xl font-extrabold hidden sm:inline">CompraFácil 60+</span>
          </div>
          <button
            type="button"
            onClick={onEnter}
            className="bg-careem-mint hover:brightness-95 text-careem-deeper font-extrabold rounded-2xl px-5 py-3 text-base sm:text-lg shadow cursor-pointer transition"
          >
            Logue ou cadastre-se
          </button>
        </div>
      </header>

      <main className="flex-1">
        <section className="careem-header text-white py-16 px-4">
          <div className="max-w-5xl mx-auto space-y-6 text-center">
            <span className="inline-block bg-careem-mint text-careem-deeper font-extrabold text-xs px-3 py-1 rounded-lg">
              Inclusão digital • Custo zero para parceiros
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight">
              Conecte seu supermercado ao público 60+ de forma simples e direta.
            </h1>
            <p className="text-emerald-100 text-lg sm:text-xl max-w-3xl mx-auto">
              O <strong>CompraFácil 60+</strong> é uma plataforma feita para que pessoas idosas façam suas compras pelo celular sem barreiras, escolhendo produtos ou enviando uma foto da lista de compras e paguem diretamente na entrega.
            </p>
            <div>
              <button
                type="button"
                onClick={onEnter}
                className="bg-careem-mint hover:brightness-95 text-careem-deeper font-extrabold rounded-2xl px-8 py-4 text-xl shadow-lg cursor-pointer transition"
              >
                Comece Aqui!
              </button>
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 py-12 space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-extrabold text-careem-dark">Como o CompraFácil 60+ ajuda o seu mercado</h2>
            <p className="text-slate-600 mt-2">
              Mais vendas locais, atendimento acessível e gestão completa em tempo real sem taxas por pedido.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 space-y-2">
              <h3 className="text-xl font-extrabold text-careem-dark">Pedidos em tempo real</h3>
              <p className="text-slate-600 text-base">
                Receba pedidos com aviso sonoro na hora, veja os itens ou a foto da lista enviada pelo cliente e acompanhe as 4 fases até a entrega.
              </p>
            </div>
            <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 space-y-2">
              <h3 className="text-xl font-extrabold text-careem-dark">Entrega segura com código</h3>
              <p className="text-slate-600 text-base">
                Cada pedido gera um código de 4 dígitos liberado ao cliente após a confirmação. Na entrega, você valida o código e recebe o pagamento presencialmente.
              </p>
            </div>
            <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 space-y-2">
              <h3 className="text-xl font-extrabold text-careem-dark">Controle total do seu perfil</h3>
              <p className="text-slate-600 text-base">
                Cadastre produtos com foto, marca e código de barras, defina horários por dia da semana e pause ou abra em feriados com um clique.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-emerald-50 border-y border-emerald-200 py-12 px-4">
          <div className="max-w-4xl mx-auto text-center space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-careem-dark">Nossa proposta</h2>
            <p className="text-slate-700 text-lg">
              Acreditamos que a tecnologia deve se adaptar às pessoas. Por isso, o aplicativo do CompraFácil 60+ foi desenhado com letras grandes, botões amplos, alto contraste e sem necessidade de senha ou cartão — permitindo que idosos comprem com autonomia e segurança no mercado do seu bairro.
            </p>
          </div>
        </section>
      </main>

      <footer className="bg-careem-dark text-emerald-200 text-center py-6 text-sm">
        CompraFácil 60+ • Plataforma de compras acessíveis
      </footer>
    </div>
  );
}
