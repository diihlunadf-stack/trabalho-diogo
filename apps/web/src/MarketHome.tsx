interface Props {
  onNavigate: (tab: 'pedidos' | 'produtos' | 'perfil') => void;
}

export default function MarketHome({ onNavigate }: Props) {
  return (
    <section className="space-y-6">
      <div className="rounded-3xl p-8 text-white careem-header shadow">
        <span className="inline-block bg-careem-mint text-careem-deeper font-extrabold text-xs px-3 py-1 rounded-lg mb-3">
          Painel do Parceiro
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">
          Bem-vindo, parceiro supermercado, ao CompraFácil 60+!
        </h1>
        <p className="text-emerald-100 text-lg mt-3 max-w-3xl">
          Nossa proposta é conectar o seu supermercado a clientes 60+ de forma simples, acessível e sem taxas por pedido.
          O cliente faz o pedido pelo aplicativo (escolhendo produtos ou enviando uma foto da lista de compras) e o pagamento é feito diretamente na entrega.
        </p>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 space-y-4">
        <h2 className="text-2xl font-extrabold text-careem-dark">Como funcionam os pedidos</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-careem-card rounded-2xl p-4">
            <p className="font-extrabold text-careem-dark">1. Aguardando confirmação</p>
            <p className="text-sm text-slate-600 mt-1">
              O pedido chega em tempo real com aviso sonoro. Antes da confirmação, tanto o mercado quanto o cliente podem cancelar.
            </p>
          </div>
          <div className="bg-careem-card rounded-2xl p-4">
            <p className="font-extrabold text-careem-dark">2. Preparando pedido</p>
            <p className="text-sm text-slate-600 mt-1">
              Ao confirmar, o código de 4 dígitos é liberado no app do cliente e você separa os itens. Apenas o mercado ainda pode cancelar nesta fase.
            </p>
          </div>
          <div className="bg-careem-card rounded-2xl p-4">
            <p className="font-extrabold text-careem-dark">3. Pedido enviado</p>
            <p className="text-sm text-slate-600 mt-1">
              Avise o cliente que o entregador saiu. Leve o código anotado para validar no momento da entrega.
            </p>
          </div>
          <div className="bg-careem-card rounded-2xl p-4">
            <p className="font-extrabold text-careem-dark">4. Pedido entregue</p>
            <p className="text-sm text-slate-600 mt-1">
              Digite no painel o código informado pelo cliente na entrega e receba o pagamento presencialmente.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-careem-dark flex items-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" /></svg>
              Pedidos
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              Receba pedidos do catálogo ou por <strong>foto da lista de compras</strong> com aviso sonoro, filtre pelos 5 status (incluindo Cancelados), busque por número (#) ou cliente e avance ou cancele pedidos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pedidos')}
            className="bg-careem-mint hover:brightness-95 text-careem-deeper font-extrabold rounded-2xl py-3 px-4 cursor-pointer"
          >
            Ir para Pedidos
          </button>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-careem-dark flex items-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" /></svg>
              Produtos
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              Cadastre seus produtos com nome e preço obrigatórios, unidade, categoria (incluindo Frios), marca, código de barras e foto local, além de ativar ou pausar itens.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('produtos')}
            className="bg-careem-mint hover:brightness-95 text-careem-deeper font-extrabold rounded-2xl py-3 px-4 cursor-pointer"
          >
            Ir para Produtos
          </button>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-careem-dark flex items-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349m-16.5 11.65V9.35m0 0a3.001 3.001 0 003.75-.615A2.993 2.993 0 009.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 002.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 003.75.614m-16.5 0a3.004 3.004 0 01-.621-4.72L4.318 3.44A1.5 1.5 0 015.378 3h13.243a1.5 1.5 0 011.06.44l1.19 1.189a3 3 0 01-.621 4.72m-13.5 8.65h3.75a.75.75 0 00.75-.75V13.5a.75.75 0 00-.75-.75H6.75a.75.75 0 00-.75.75v3.75c0 .415.336.75.75.75z" /></svg>
              Perfil
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              Edite logo, nome social, endereço, contato e <strong>horários por dia da semana</strong>. Use os botões de slide para pausar o mercado ou abrir em feriados, e exclua o perfil em 2 etapas se precisar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('perfil')}
            className="bg-careem-mint hover:brightness-95 text-careem-deeper font-extrabold rounded-2xl py-3 px-4 cursor-pointer"
          >
            Ir para Perfil
          </button>
        </div>
      </div>
    </section>
  );
}
