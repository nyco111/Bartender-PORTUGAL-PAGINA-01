# Checkout internacional do Kit Completo

O ficheiro index.html da raiz continua a usar a Hotmart. Este módulo serve uma versão alternativa da mesma página, com a janela de pagamento em seis idiomas para catorze mercados. A língua do kit vendido é português. O checkout identifica essa língua antes da compra.

## Prévia local

Na pasta checkout, com Node.js 22.13 ou posterior, execute `node server.mjs`. Abra [a janela de pagamento](http://localhost:51793/#pagamento). Use o seletor de país ou teste, por exemplo, [a Alemanha](http://localhost:51793/?country=DE#pagamento) e [os Estados Unidos](http://localhost:51793/?country=US#pagamento). Execute `node --test server.test.mjs integration.test.mjs` num ambiente sem credenciais. Os testes de integração substituem todas as chamadas externas por respostas locais.

| País | Idioma | Preço fixo |
| --- | --- | --- |
| Portugal | Português | 19,99 EUR |
| Espanha | Espanhol | 19,00 EUR |
| França | Francês | 19,00 EUR |
| Itália | Italiano | 19,00 EUR |
| Alemanha | Alemão | 19,00 EUR |
| Reino Unido | Inglês britânico | 15,00 GBP |
| Estados Unidos | Inglês americano | 17,99 USD |
| México | Espanhol | 372,00 MXN |
| Argentina | Espanhol | 34 450,00 ARS |
| Chile | Espanhol | 19 394 CLP |
| Colômbia | Espanhol | 66 002,00 COP |
| Peru | Espanhol | 67,00 PEN |
| Uruguai | Espanhol | 775,00 UYU |
| Costa Rica | Espanhol | 8 399,00 CRC |

Os preços vêm da oferta existente. Não há conversão automática de moeda. Em prévia, o país indicado no URL tem prioridade inicial, seguido da seleção desta sessão. Sem indicação, tenta-se a localização por IP já usada na página e usa-se a região do navegador ou Portugal como alternativa. O país pode ser corrigido antes do pagamento. Uma resposta de localização tardia não altera o formulário em utilização.

A prévia envia apenas a referência e o país ao simulador local. Use apenas dados fictícios. O Apple Pay é ilustrativo e só aparece nesta prévia. A integração do cartão usa o Payment Element v3 nos dois modos com credenciais. Os campos alojados são traduzidos conforme os idiomas disponíveis no SDK da Pagou.ai.

## Métodos locais

As bandeiras são ficheiros locais de [flag-icons 7.10.0](https://github.com/lipis/flag-icons), com [licença MIT](../assets/flag-icons-LICENSE.txt). O seletor nativo em dispositivos móveis mantém a bandeira ao lado do país selecionado.

Na prévia e nos pagamentos locais, o formulário próprio não pede morada. Em sandbox e produção, o cartão começa apenas com o e-mail e o elemento seguro da Pagou.ai. «Continuar» abre os dados de faturação antes de criar a transação. O [guia de autenticação](https://developer.pagou.ai/frontend/payment-element/three-d-secure) pede os dados do comprador nesse momento, antes de se saber se o banco apresentará um desafio. Só o botão final inicia o pagamento. A Hotmart gere os campos do seu próprio formulário.

A opção de cartão usa o Payment Element. A segunda opção usa [pagamentos locais da Pagou.ai](https://developer.pagou.ai/payments/vouchers/accept-payments) com method=voucher, sem token de cartão. Na [prévia do México](http://localhost:51793/?country=MX#pagamento) escolha SPEI e simule a geração de uma referência sem valor. No formulário de teste local, os documentos são fictícios e nunca saem do navegador.

| País | Opção local | Documentos da API |
| --- | --- | --- |
| MX | Transferência SPEI | RFC, CURP |
| AR | Pagamento local, incluindo Mercado Pago quando habilitado | DNI, CUIT |
| CL | Webpay | RUT, RUN |
| CO | Pagamento local, incluindo PSE quando habilitado | CC, NIT |
| PE | Agente ou banco | DNI, RUC |
| UY | Redpagos | CI, RUC |
| CR | Pagamento em dinheiro | CDI |

Em produção, PAGOU_LIVE_COUNTRIES ativa países para cartão. Configure PAGOU_VOUCHER_COUNTRIES com o subconjunto, separado por vírgulas, em que os métodos locais foram verificados na conta. A lista de vouchers começa vazia. Use PAGOU_AR_ROUTE=mercadopago ou PAGOU_CO_ROUTE=pse apenas se a Pagou.ai confirmar a respetiva rota. Estas variáveis controlam o nome mostrado, pois o processador determina o método efetivo. A página não ativa serviços no painel. O boleto brasileiro fica fora do catálogo.

Os montantes usam duas casas decimais na API de vouchers, incluindo CLP. O servidor confere base_amount quando há conversão. Uma referência emitida continua pendente. A janela consulta a mesma transação e mostra os dados recebidos pelo servidor, incluindo instruções tardias. A referência da encomenda fica na sessão do separador. Não volte a pagar sem confirmar o estado. A consulta ao banco ou a autorização de um pagamento pode abrir uma página externa. Configure as notificações de pagamento e reembolso para garantir o acesso após a confirmação.

O seletor apresenta diretamente os métodos de pagamento de cada país. Na [prévia da Colômbia](http://localhost:51793/?country=CO#pagamento), o cartão e o PSE ilustram os fluxos da Pagou.ai. Efecty, Nequi e Addi ilustram a escolha de um método na Hotmart. O ambiente de testes não inicia sessões de pagamento reais.

Na produção a lista adicional começa vazia. Configure HOTMART_METHODS apenas com métodos verificados para a oferta em cada país. Por exemplo, `CO:efecty,CO:nequi,CO:addi,PT:paypal,MX:oxxo`. Os nomes e países permitidos estão em brandLists no servidor. A opção escolhida abre a oferta dentro da janela e indica o método a confirmar no formulário da Hotmart. Os parâmetros públicos de pré-preenchimento não garantem a seleção automática desses métodos. A Hotmart determina a disponibilidade, o preço e a entrega nessa rota. O seletor de país mantém “Outro país” para mercados fora do catálogo.

Os ícones de cartão, notas, banco e carteira são SVG próprios. Marcas de pagamento obtidas nos sites da [Nequi](https://www.nequi.com.co), [Addi](https://co.addi.com), [Worldvectorlogo](https://worldvectorlogo.com/logo/efecty) e na biblioteca de logótipos de pagamento [Jumpseller](https://assets.jumpseller.com/public/payment-logos/paypal.svg).

## Verificação antes de aceitar pagamentos

1. Obter confirmação da Pagou.ai para o cartão em cada moeda, incluindo EUR e GBP, e para o domínio da integração. O suporte a euros no link avulso não comprova suporte em POST /v2/transactions. Este fluxo exige preço final fixo, sem repasse de spread ao comprador. Validar também o tratamento dos impostos, a oferta e as regras de reembolso de cada mercado.
2. Configurar `CHECKOUT_MODE=sandbox`, `PAGOU_SANDBOX_PUBLIC_KEY`, `PAGOU_SANDBOX_TOKEN` e `PAGOU_SANDBOX_WEBHOOK_TOKEN` no processo de teste. Usar apenas cartões oficiais de teste e endereços de e-mail @example.com. Confirmar a origem permitida para os campos alojados. O servidor local espera localhost e precisa de encaminhamento HTTPS para os webhooks. A base de testes é pedidos-sandbox.sqlite.
3. Validar uma compra de teste, um desafio 3DS, uma recusa, uma falha de rede e uma reversão para cada mercado. O SDK gere a autenticação do banco. O servidor fixa o valor e valida os eventos. O endpoint de notificações é POST /webhooks/pagou com assinatura ativa. O painel da Hotmart continua independente.
4. Integrar o serviço de entrega do produto e testar a atribuição e revogação de acesso antes de ativar vendas. Uma venda da Pagou.ai não cria uma compra na Hotmart nem dispara os seus webhooks.

## Servidor para ativação por mercado

Requer processo Node com disco persistente, proxy HTTPS e controlo de frequência de pedidos na entrada. O servidor escuta apenas em 127.0.0.1, na porta CHECKOUT_PORT ou 51793. Encaminhar o domínio com o Host original, sem cache no HTML e nas rotas da API. O proxy deve remover qualquer X-Checkout-Country vindo do cliente e fornecer esse cabeçalho com o código ISO de duas letras em maiúsculas obtido por geolocalização. Se faltar ou não estiver na lista de mercados ativados, é servida a página original da Hotmart. A API só aceita os mercados ativados. A loja original não implementa bloqueio geográfico de vendas no Brasil.

Variáveis de produção, a definir num gestor de segredos fora do repositório:

- CHECKOUT_MODE=production, CHECKOUT_ORIGIN com a origem HTTPS sem barra final e CHECKOUT_DB com caminho absoluto para SQLite persistente fora da raiz pública.
- PAGOU_LIVE_COUNTRIES com códigos separados por vírgula, apenas após aprovação e teste. PAGOU_LIVE_PUBLIC_KEY, PAGOU_LIVE_TOKEN e PAGOU_LIVE_WEBHOOK_TOKEN separados dos de sandbox.
- KIT_SUPPORT_URL com a página HTTPS de apoio e reembolsos. KIT_DELIVERY_URL e KIT_DELIVERY_TOKEN para o serviço de entrega HTTPS. Nunca guardar segredos no HTML, no Git ou nas mensagens.

A entrega requer um serviço próprio que aceite POST em JSON com ref, email, country, sku e action. A autenticação usa Bearer. A ação grant entrega acesso, refunded e chargedback tratam reversões e partially_refunded exige conciliação. O serviço deve deduplicar pela Idempotency-Key recebida e responder 2xx apenas após aceitar o evento. O servidor devolve erro à Pagou.ai se a entrega falhar, permitindo nova tentativa. Monitorizar eventos esgotados no painel, reconciliar o estado com a API e verificar pedidos por confirmar antes de qualquer nova cobrança. O registo local guarda referências, estados, preço e moeda, sem dados brutos de cartão ou morada.

O Apple Pay real depende da aprovação do comercial e do procedimento de integração da carteira. Continua indisponível nos modos ligados à Pagou.ai.

[SDK v3](https://developer.pagou.ai/frontend/payment-element/sdk-reference) · [Cartão e 3DS](https://developer.pagou.ai/frontend/payment-element/three-d-secure) · [Transações](https://developer.pagou.ai/api-reference/transactions/create) · [Notificações](https://developer.pagou.ai/webhooks/payment-events) · [Cotações](https://developer.pagou.ai/frontend/payment-element/fx-quotes)
