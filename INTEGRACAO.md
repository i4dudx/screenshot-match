# Integração: plataforma de pedidos → agente AeroFood

Demonstração em que os pedidos feitos na plataforma comercial
([henriqueechb/screenshot-perfect](https://github.com/henriqueechb/screenshot-perfect))
chegam automaticamente à Central do AeroFood, onde o agente escolhe o drone e administra a entrega.

```
Cliente finaliza pedido ──► Plataforma (servidor) ──POST /api/integracao/pedidos──► AeroFood
                                                                                     │ motor do agente
Página "Acompanhar pedido" ◄──GET /api/integracao/pedidos/:id (a cada 5 s)───────────┘
```

## Configuração (uma vez)

1. Gere uma chave aleatória longa (por exemplo, com um gerador de senhas). Ela é a mesma nos dois projetos.
2. **No AeroFood** (Lovable → Secrets):
   - `AEROFOOD_INTEGRATION_KEY` = a chave
   - `AEROFOOD_INTEGRATION_USER_ID` = ID do usuário cuja operação vai receber os pedidos
     (Lovable → Cloud → Users → copiar o ID da conta usada na apresentação)
3. **Na plataforma de pedidos** (Secrets do Lovable ou variáveis de ambiente da hospedagem, ex.: Vercel):
   - `AEROFOOD_AGENT_URL` = endereço publicado do AeroFood, sem barra no final
   - `AEROFOOD_AGENT_KEY` = a mesma chave
4. Publique os dois projetos.

Sem essas variáveis, cada projeto continua funcionando sozinho; a integração só fica desligada.

## API do AeroFood

Todas as chamadas exigem `Authorization: Bearer <AEROFOOD_INTEGRATION_KEY>`.

### Criar pedido — `POST /api/integracao/pedidos`

```json
{
  "externalId": "AF-123456",
  "restaurant": "Burger Lab",
  "destination": "Praça do Arsenal",
  "weightKg": 1.27,
  "legs": [0.4, 0.9, 0.5],
  "customer": "Maria",
  "source": "Plataforma AeroFood"
}
```

- `legs` (km): base → restaurante, restaurante → destino, destino → base. Opcional; padrão `[1, 1, 1]`.
- Reenviar o mesmo `externalId` não duplica: devolve o pedido existente (`200`).
- Respostas: `201` criado · `200` já existia · `400` dados inválidos · `401` chave errada ·
  `409` operação ocupada (tente de novo) · `422` recusado pelas regras (ex.: acima de 4,5 kg) ·
  `503` integração não configurada.

### Consultar status — `GET /api/integracao/pedidos/:externalId`

```json
{
  "order": {
    "orderId": "AF1001",
    "externalId": "AF-123456",
    "status": "Em missão",
    "stage": 2,
    "label": "Pedido em voo para o ponto de entrega",
    "drone": "D01",
    "paused": false
  },
  "agentActive": true
}
```

## Roteiro da demonstração

1. Na plataforma, faça login, monte o carrinho e confirme o pedido.
2. No AeroFood (logado na conta configurada), o pedido aparece em **Pedidos** com "via Plataforma AeroFood".
3. Clique em **Confirmar pronto**: o agente avalia os cinco drones e despacha o mais adequado.
4. Avance as etapas da missão; a página de acompanhamento da plataforma mostra o progresso em até 5 s
   e passa para "Pronto para retirada" quando o drone entrega.

## Limites conhecidos (demonstração)

- Os pedidos ficam no mesmo registro JSON da operação (`operations.state`). Para volume real,
  pedir ao Lovable uma tabela própria de pedidos e de decisões.
- A confirmação de preparo do restaurante continua manual na Central.
- Na plataforma, os pedidos continuam guardados só na aba do navegador (sessionStorage).
