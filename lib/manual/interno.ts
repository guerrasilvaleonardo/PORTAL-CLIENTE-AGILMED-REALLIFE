import type { Bloco, Manual } from './tipos'

/*
 * MANUAL DO TIME INTERNO (perfis atendimento, gestor e admin).
 * Regra do projeto: TODA alteração do portal entra no mesmo PR aqui
 * (time interno) e, se o cliente vê ou é afetado, em cliente.ts.
 */

const MENU = ['Painel', 'Atendimento', 'Estrelas', 'Chamados', 'Colaboradores', 'EPI', 'Inspeções', 'Certificados', 'Documentos SST', 'Treinamentos', 'Conversas']
const menu = (ativo: string, n?: number): Bloco => ({ t: 'menu', itens: MENU, ativo, n })

const manualInterno: Manual = {
  titulo: 'Manual do Time Interno',
  publico: 'Uso interno · Atendimento, Gestão e Administração',
  capitulos: [
    {
      id: 'visao-geral',
      titulo: 'Visão geral e perfis',
      rotas: ['/perfil'],
      slides: [
        {
          titulo: 'Para que serve o portal',
          texto:
            'O portal é onde recebemos, priorizamos e resolvemos os pedidos dos clientes das duas marcas (ÁgilMed e Real Life), com prazo medido em horas úteis, histórico completo e reconhecimento da equipe pelo Programa de Estrelas.',
          passos: [
            'Chamados entram pelo cliente (ou são abertos por nós em nome dele) e caem no Quadro de chamados.',
            'Cada chamado tem responsável, prioridade, prazo (SLA), conversas, etapas, anexos e histórico.',
            'Painel, Prioridades, Agenda e Desempenho ajudam a organizar a fila e a carga de cada um.',
            'Certificados e Treinamentos acompanham a validade e o andamento EAD dos colaboradores dos clientes. Documentos SST controla prazos, revisões e versões assinadas de PGR, PCMSO, laudos e programas de cada empresa.',
            'Cliente novo: no primeiro acesso, a tela Início abre sozinha o vídeo de boas-vindas (3 min, o Lif explicando o portal) e só libera quando ele termina. Depois o vídeo fica no botão "Vídeo: como usar o portal" e pode ser fechado a qualquer momento. Depois de assistido uma vez, não abre mais sozinho em nenhum navegador ou aparelho: a data fica em profiles.video_boas_vindas_em e também na conta da pessoa (Supabase Auth). Se o vídeo não carregar, a pessoa segue usando o portal e ele volta a abrir sozinho só no próximo acesso.',
          ],
        },
        {
          titulo: 'Perfis de acesso',
          tela: {
            url: '/administracao/usuarios',
            blocos: [
              { t: 'tabela', colunas: ['Perfil', 'O que faz'], linhas: [['Atendimento', 'Atende chamados, transfere, muda status'], ['Gestor', '+ empresa, feriados, estrelas'], ['Administrador', '+ gerencia outros administradores'], ['Cliente', 'Abre e acompanha os próprios chamados']] },
            ],
          },
          passos: [
            'Atendimento: trabalha a fila, conversa com o cliente, muda status, transfere chamados, cria etapas e gerencia a própria agenda.',
            'Gestor: tudo do atendimento, mais mover chamado de empresa, cadastrar feriados, editar a agenda de qualquer pessoa, decidir extensões de prazo e configurar o Programa de Estrelas.',
            'Administrador: tudo do gestor, mais criar, promover e editar administradores.',
          ],
        },
        {
          titulo: 'Menu e botão de ajuda',
          tela: { url: '/painel', blocos: [menu('Painel', 1), { t: 'topo', sobre: 'Painel central', titulo: 'Olá, Ana.' }] },
          passos: [
            'Menu da equipe: Painel, Atendimento, Estrelas, Chamados, Certificados, Documentos SST, Treinamentos e Conversas. O botão "?" abre este manual no assunto da tela atual. Sair encerra o acesso.',
          ],
          dica: 'Meu perfil (dados e troca de senha) fica no link "Meu perfil", no topo de todas as telas. Mensagem nova em chamado seu (responsável, aberto ou solicitado por você) acende um balão vermelho na aba Atendimento; mensagem nova em Conversas acende o balão na aba Conversas.',
          link: { href: '/perfil', rotulo: 'Abrir Meu perfil' },
        },
      ],
    },

    {
      id: 'painel',
      titulo: 'Painel central',
      rotas: ['/painel'],
      slides: [
        {
          titulo: 'O que o Painel mostra',
          tela: {
            url: '/painel',
            blocos: [
              menu('Painel'),
              { t: 'stats', n: 1, itens: [{ rotulo: 'Chamados em aberto', valor: '18' }, { rotulo: 'Urgentes na fila', valor: '2', tom: 'ruim' }, { rotulo: 'Certificados vencidos', valor: '0' }, { rotulo: 'Vencem em 30 dias', valor: '4', tom: 'alerta' }, { rotulo: 'Comigo agora', valor: '5' }] },
              { t: 'grafico', n: 2 },
              { t: 'cartoes', n: 3, itens: [{ titulo: 'Atendimento', texto: 'Abrir fila' }, { titulo: 'Desempenho', texto: 'Ver desempenho' }, { titulo: 'Empresas', texto: 'Gerenciar' }, { titulo: 'Usuários', texto: 'Gerenciar' }] },
              { t: 'tabela', n: 4, colunas: ['Meus atendimentos', 'Empresa', 'Prazo'], linhas: [['#120 Atualizar PGR', 'Empresa A', '6h úteis restantes'], ['#118 Exames', 'Empresa B', '2h em atraso']] },
            ],
          },
          passos: [
            'Indicadores do dia. "Comigo agora" fica vermelho se algum chamado seu estiver atrasado.',
            'Gráficos: chamados por situação (90 dias), prazo da fila aberta, treinamentos no EAD e fila por empresa.',
            'Módulos: atalhos para cada área do portal, incluindo Meu perfil.',
            'Meus atendimentos: chamados no seu nome, com o prazo. "Minha fila de prioridades" e "Ver no quadro" levam à sua fila.',
          ],
          dica: 'Gestor e admin também veem "Carga por atendente": clique numa linha para abrir o quadro filtrado por aquela pessoa. A pílula "sem responsável" mostra o que ninguém assumiu.',
        },
      ],
    },

    {
      id: 'quadro',
      titulo: 'Quadro de chamados',
      rotas: ['/atendimento'],
      slides: [
        {
          titulo: 'O quadro (kanban)',
          tela: {
            url: '/atendimento',
            blocos: [
              menu('Atendimento'),
              { t: 'topo', sobre: 'Atendimento', titulo: 'Quadro de chamados', botoes: ['Prioridades', 'Agenda', '★ Estrelas', 'Histórico', 'Modo TV', 'Atualizar'] },
              { t: 'campos', n: 1, itens: [{ rotulo: 'Buscar', valor: 'assunto, nº ou empresa' }, { rotulo: 'Empresa', valor: 'Todas' }, { rotulo: 'Prioridade', valor: 'Todas' }, { rotulo: 'Responsável', valor: 'Meus atendimentos' }] },
              {
                t: 'kanban',
                n: 2,
                colunas: [
                  { titulo: 'Aberto', cartoes: [{ texto: '#121 FORA DO PRAZO', tom: 'ruim' }, { texto: '#125 Exames' }] },
                  { titulo: 'Em andamento', cartoes: [{ texto: '#120 PRÓXIMO DO PRAZO', tom: 'alerta' }] },
                  { titulo: 'Aguardando cliente', cartoes: [{ texto: '#112 PCMSO' }] },
                  { titulo: 'Atendimento suspenso', cartoes: [{ texto: '#115 REVISÃO VENCIDA', tom: 'ruim' }, { texto: '#118 REVISAR HOJE', tom: 'alerta' }] },
                  { titulo: 'Resolvido', cartoes: [{ texto: '#110 Laudo', tom: 'bom' }] },
                  { titulo: 'Encerrado', cartoes: [{ texto: '#101 NR-35' }] },
                  { titulo: 'Cancelado', cartoes: [{ texto: '#109 Duplicado' }] },
                ],
              },
            ],
          },
          passos: [
            'Filtros: busca, empresa, prioridade e responsável ("Meus atendimentos", "Sem responsável" ou uma pessoa).',
            'Campo Empresa (aqui e em Histórico, Certificados, Análise mensal, Documentos SST e Treinamentos): em vez de rolar a lista, digite parte do nome ou do código (acentos, maiúsculas e ordem das palavras não importam). Setas escolhem, Enter confirma, Esc fecha; o ✕ volta para "Todas as empresas".',
            'A busca procura no título, número, categoria, empresa, descrição e nas mensagens da conversa, sem diferenciar acentos, maiúsculas ou ordem das palavras ("antonio da conceicao lopes" acha "Lopes, Antônio Conceição"). Quando acha fora do título, o cartão mostra "Encontrado na descrição" ou "Encontrado na conversa".',
            'Cada coluna é uma situação. O cartão mostra número, assunto, empresa, % das etapas, prazo e as iniciais do responsável. Selo vermelho FORA DO PRAZO e amarelo PRÓXIMO DO PRAZO. O selo "nova" piscando indica mensagem não lida num chamado seu.',
            'Encerrado e Cancelado mostram só os chamados das últimas 72 horas (corridas). Os mais antigos saem do quadro e ficam no botão Histórico, com abas, filtros e busca; o link "Ver N no histórico" no pé da coluna leva direto. Nada é excluído: a busca do quadro continua achando todos e eles seguem nos indicadores, no dashboard e nas estrelas.',
            'Limite de chamados em andamento (fase 1, só aviso): o topo do quadro mostra "Meus em andamento" (ex.: 4 de 5). Ao colocar em Em andamento um chamado de alguém que já está no limite, o portal pergunta se quer continuar; nada é bloqueado. Urgente nunca recebe o aviso. Aguardando cliente e Suspenso não contam. O mesmo aviso aparece na tela do chamado, ao mudar a situação para Em atendimento ou ao trocar o responsável de um chamado que já está em andamento.',
            'Ordem dos cartões em cada coluna (aparece escrita no topo): Aberto e Em andamento seguem a mesma regra da tela Prioridades, com urgentes no topo, depois o prazo mais próximo (atrasados primeiro, do maior atraso para o menor), depois prioridade e data de abertura. Aguardando cliente: quem espera há mais tempo primeiro. Resolvido: resolvido há mais tempo primeiro (próximos a encerrar sozinhos). Encerrado e Cancelado: mais recentes primeiro.',
            'Atendimento suspenso fica em ordem da próxima revisão. A data aparece no cartão: amarelo piscando com REVISAR HOJE no dia, vermelho piscando com REVISÃO VENCIDA depois. O indicador "Suspensos a revisar" no topo soma os dois casos.',

            'Chamados pelo site: o botão de WhatsApp do site da Real Life abre um formulário que cria o chamado aqui, com assunto "Site: ..." e prazo Normal. Se o e-mail é de um usuário cliente, o chamado entra na empresa dele; se não, na empresa "Contatos do site" (pedido novo/lead). Nome, empresa, e-mail e telefone estão na descrição; a pessoa recebe o protocolo por e-mail e pode seguir no WhatsApp citando o número. Quando o contato virar cliente, cadastre a empresa e o usuário dele: os próximos pedidos com esse e-mail entram direto na empresa.',
          ],
        },
        {
          titulo: 'Mudar a situação arrastando',
          passos: [
            'Arraste o cartão para outra coluna para mudar a situação. Aparece "Chamado #N movido para X" e o cliente recebe e-mail.',
            'Levar para Aguardando cliente pausa o prazo. Levar para Resolvido ou Encerrado registra a data de resolução.',
            'Levar para Atendimento suspenso abre uma janela com motivo, observação (só a equipe vê) e próxima atualização, todos obrigatórios. O SLA pausa na hora e o cliente recebe o motivo e a data. Para retomar, arraste para outra coluna: o prazo é estendido pelas horas úteis suspensas.',
            'Levar para Cancelado (só gestor e admin) abre a janela de cancelamento com motivo e observação obrigatórios. Para desfazer, o gestor arrasta de volta para Aberto ou Em andamento.',
            'Clique no cartão para abrir a tela de atendimento do chamado.',
            'Modo TV: tela cheia para monitor da sala, sem arrastar, atualizando sozinha a cada minuto.',
          ],
          atencao: 'Só mova para Resolvido quando a solução tiver sido entregue e comunicada na conversa. Resolver antes da hora gera reabertura e suspende as estrelas.',
        },
      ],
    },

    {
      id: 'tela-chamado',
      titulo: 'Atender um chamado',
      rotas: ['/atendimento/*', '/chamados/*'],
      slides: [
        {
          titulo: 'Visão geral da tela de atendimento',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'topo', sobre: 'Atendimento interno · Empresa A', titulo: '#120 Atualizar PGR da filial' },
              {
                t: 'duas',
                esquerda: [
                  { t: 'campos', n: 1, itens: [{ rotulo: 'Aberto por', valor: 'Maria Souza' }, { rotulo: 'Categoria', valor: 'Segurança do Trabalho' }, { rotulo: 'Prazo SLA', valor: '21/10 15:00 · 6h úteis restantes' }] },
                  { t: 'checklist', n: 2, itens: [{ texto: 'Visita técnica', feito: true }, { texto: 'Emissão do documento 🔒 só equipe' }] },
                  { t: 'chat', n: 3, msgs: [{ autor: 'Maria', etiqueta: 'Cliente', texto: 'Segue a lista de funções.' }, { autor: 'Ana', etiqueta: 'Equipe', texto: 'Recebido, obrigada!', eu: true }] },
                ],
                direita: [{ t: 'campos', n: 4, itens: [{ rotulo: 'Status', valor: 'Em atendimento', largo: true }, { rotulo: 'Prioridade', valor: 'Normal', largo: true }, { rotulo: 'Responsável', valor: 'Ana', largo: true }] }],
              },
            ],
          },
          passos: [
            'Detalhes do chamado: empresa, quem abriu, categoria, datas, prazo e descrição.',
            'Etapas do atendimento: o plano de trabalho e o % concluído.',
            'Conversas: chat com o cliente. Abaixo ficam Anexos, Links de acesso e Histórico e SLA.',
            'Gestão do chamado (coluna da direita): status, prioridade, empresa, responsável e solicitante do cliente (quem pediu e avalia o atendimento).',
          ],
        },
        {
          titulo: 'Assumir e transferir',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Responsável', valor: 'Ana (eu)', largo: true }] },
              { t: 'botoes', n: 2, itens: [{ rotulo: 'Transferir chamado', primario: true }] },
            ],
          },
          passos: [
            'Para assumir, escolha o seu nome na lista Responsável. Para passar adiante, escolha o colega.',
            'Clique em Transferir chamado. O novo responsável recebe o e-mail "Chamado #N está com você".',
            'Só quem tem autorização no cadastro altera o responsável ou transfere: hoje, Leonardo e Priscila. Para os demais, o campo Responsável aparece só para consulta; peça a um deles a distribuição do chamado.',
          ],
          atencao: 'Chamado sem responsável: qualquer pessoa da equipe pode clicar em "Assumir este chamado" (no painel do chamado, em Responsável). Trocar o responsável de um chamado que já tem dono, ou passar para outra pessoa, continua só com os autorizados (Leonardo e Priscila). Chamado sem responsável não entra no desempenho de ninguém e, se for resolvido assim, não gera estrelas.',
        },
        {
          titulo: 'Horário de atendimento (trava)',
          texto:
            'Fora do horário de atendimento (segunda a sexta, 8h às 17h, horário de Porto Velho, exceto feriados cadastrados), a equipe só consulta os chamados.',
          passos: [
            'Nesse período aparece uma faixa amarela no topo: "Fora do horário de atendimento".',
            'Ficam bloqueados: responder ao cliente, mudar situação, assumir ou transferir, prioridade, etapas, anexos, links e abrir chamado. Consultar, ler e usar Conversas continua liberado.',
            'Das 12h às 13h fica liberado, para não travar quem estende um atendimento.',
            'Quem tem "Pode atender chamados fora do horário" marcado no cadastro (Administração › Usuários) trabalha normalmente a qualquer hora. Só administrador marca ou desmarca.',
          ],
          atencao: 'O bloqueio é feito pelo banco de dados: não adianta tentar por outra tela. Clientes e as rotinas automáticas (encerramento, cobrança, alertas) não são afetados.',
        },
        {
          titulo: 'Mudar o status',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'opcoes', n: 1, itens: [{ rotulo: 'Aberto' }, { rotulo: 'Em atendimento', ativo: true }, { rotulo: 'Aguardando cliente' }, { rotulo: 'Atendimento suspenso' }, { rotulo: 'Resolvido' }, { rotulo: 'Encerrado' }, { rotulo: 'Cancelado' }] },
              { t: 'botoes', n: 2, itens: [{ rotulo: 'Salvar status', primario: true }] },
            ],
          },
          passos: [
            'Escolha a nova situação. Aguardando cliente pausa o prazo; Resolvido entrega a solução; voltar para Aberto ou Em atendimento reabre.',
            'Clique em Salvar status. O cliente recebe e-mail e o sistema publica uma mensagem automática na conversa.',
            'Ao pôr em Aguardando cliente, escreva na conversa exatamente o que falta (documento, dado, confirmação e de quem). O e-mail de cobrança mostra em "O que precisamos" a última mensagem da equipe no chamado: se ela não disser o que falta, o lembrete repete um texto que não ajuda o cliente.',
          ],
          dica: 'Responder na conversa de um chamado Aberto já o passa para Em atendimento automaticamente.',
          atencao:
            'Use Aguardando cliente só quando o próximo passo depender de fato do cliente, e diga na conversa o que falta. A pausa vale até ele responder. Parado além do prazo da empresa (padrão 7 dias, ajustável em Administração > Empresas), o cliente recebe cobrança por e-mail a cada 3 dias úteis e vê aviso vermelho no painel. Atendimento suspenso é para impedimento fora do seu controle, não para esperar o cliente.',
        },
        {
          titulo: 'Suspender o atendimento',
          texto:
            'Para impedimento fora do controle do atendente: sistema indisponível, falha de software, dependência de fornecedor ou de terceiros (órgão, concessionária).',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'topo', sobre: 'Atendimento suspenso', titulo: 'Suspender o chamado #115' },
              { t: 'campos', n: 1, itens: [{ rotulo: 'Motivo', valor: 'Indisponibilidade de sistema', obrigatorio: true }, { rotulo: 'Próxima atualização', valor: '22/10/2026', obrigatorio: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Observação (só a equipe vê)', valor: 'eSocial fora do ar; retomar quando o envio voltar', largo: true, obrigatorio: true }] },
              { t: 'botoes', n: 3, itens: [{ rotulo: 'Cancelar' }, { rotulo: 'Suspender atendimento', primario: true }] },
            ],
          },
          passos: [
            'No Quadro, arraste o cartão para a coluna Atendimento suspenso; ou, na tela do chamado, escolha Atendimento suspenso no status e clique em Salvar status.',
            'Preencha motivo, observação (mínimo 10 caracteres) e a data da próxima atualização (hoje ou depois). Sem esses dados o sistema não deixa suspender.',
            'O SLA pausa na hora. O cliente recebe e-mail e mensagem automática com o motivo e a próxima atualização; a observação fica só com a equipe.',
            'Para retomar, mude a situação (por exemplo, Em atendimento). O prazo é estendido pelas horas úteis em que o chamado ficou suspenso e o cliente é avisado da retomada.',
          ],
          atencao:
            'Nas estrelas, a extensão por suspensão fica "Aguardando gestor": só vale se o gestor autorizar, e nunca se o prazo já estava vencido quando a suspensão começou. Não use para esperar o cliente: para isso existe Aguardando cliente.',
        },
        {
          titulo: 'Revisar um chamado suspenso',
          texto:
            'Todo suspenso tem data de próxima atualização. Nessa data o atendente precisa agir: reativar o atendimento ou reprogramar a revisão. Assim o suspenso não fica parado sem ninguém olhar.',
          tela: {
            url: '/atendimento',
            blocos: [
              { t: 'topo', sobre: 'Revisar hoje', titulo: '#311 · Treinamento da NR 05 — CIPA' },
              { t: 'opcoes', n: 1, itens: [{ rotulo: 'Reativar o atendimento' }, { rotulo: 'Reprogramar a revisão', ativo: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Nova data de revisão', valor: '13/11/2026', obrigatorio: true }, { rotulo: 'Motivo da reprogramação (só a equipe vê)', valor: 'Cliente confirmou a prática para a próxima semana', largo: true, obrigatorio: true }] },
              { t: 'botoes', n: 3, itens: [{ rotulo: 'Cancelar' }, { rotulo: 'Confirmar reprogramação', primario: true }] },
            ],
          },
          passos: [
            'No dia da revisão, o cartão pisca em amarelo (REVISAR HOJE) e ganha o botão "Revisar agora". Passou do dia sem ação: pisca em vermelho (REVISÃO VENCIDA) com o botão "Reativar ou reprogramar". Na tela do chamado, o mesmo botão fica no quadro vermelho de suspensão (e lá dá para reprogramar antes da data).',
            'Reativar: o chamado volta para Em andamento, o prazo é estendido pelas horas úteis suspensas e o cliente é avisado da retomada.',
            'Reprogramar: informe a nova data (hoje ou depois) e o motivo. O chamado continua suspenso e o prazo segue pausado. O cliente vê a nova data e recebe mensagem automática; o motivo fica só com a equipe.',
            'Às 6h de cada dia útil, o responsável recebe e-mail com os seus suspensos de hoje e vencidos. Vencido há 1 dia útil ou mais (ou sem responsável), o gestor também recebe.',
            'Para o cliente, revisão vencida não aparece como "vencida": no portal dele fica "Próxima atualização: em andamento pela equipe".',
          ],
          atencao:
            'Revisão vencida e reprogramações NÃO tiram estrelas. Elas aparecem no Desempenho da equipe, no quadro "Revisão de suspensos".',
        },
        {
          titulo: 'Cancelar um chamado (gestor e admin)',
          texto:
            'Para chamado que não deve ser atendido: duplicado, aberto por engano, desistência do cliente, fora do escopo contratado, sem retorno do cliente ou substituído por outro chamado.',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'topo', sobre: 'Cancelamento', titulo: 'Cancelar o chamado #210' },
              { t: 'campos', n: 1, itens: [{ rotulo: 'Motivo', valor: 'Chamado duplicado', obrigatorio: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Observação (só a equipe vê)', valor: 'Duplicado do #205, que segue em atendimento', largo: true, obrigatorio: true }] },
              { t: 'botoes', n: 3, itens: [{ rotulo: 'Voltar' }, { rotulo: 'Cancelar chamado', primario: true }] },
            ],
          },
          passos: [
            'No Quadro, arraste o cartão para a coluna Cancelado; ou, na tela do chamado, escolha Cancelado no status e clique em Salvar status.',
            'Escolha o motivo da lista (em "Outro", descreva o motivo, que o cliente verá) e escreva a observação interna (mínimo 10 caracteres).',
            'O cliente recebe e-mail e mensagem automática com o motivo; a observação fica só com a equipe.',
            'Para desfazer, mude a situação para Aberto ou Em atendimento. O cliente é avisado e o registro do cancelamento fica guardado no chamado.',
          ],
          dica: 'Em Atendimento > Desempenho, o quadro "Cancelados por motivo" mostra quantos chamados foram cancelados no período e por quê.',
          atencao:
            'Só gestor e admin cancelam ou desfazem; o atendente pede ao gestor. Só se cancela chamado em aberto (inclusive suspenso): Resolvido e Encerrado não se cancelam. Cancelado fica fora do SLA e das estrelas e não pede avaliação, por isso não use para tirar do indicador um chamado que foi atendido com atraso.',
        },
        {
          titulo: 'Prioridade e empresa (gestor e admin)',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Prioridade', valor: 'Alta', largo: true }] },
              { t: 'botoes', itens: [{ rotulo: 'Salvar prioridade', primario: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Empresa', valor: 'Empresa B', largo: true }] },
              { t: 'botoes', itens: [{ rotulo: 'Mover para esta empresa', primario: true }] },
            ],
          },
          passos: [
            'Prioridade: só o Leonardo altera. Salvar refaz o prazo mantendo as pausas e feriados já descontados, e avisa o cliente.',
            'Empresa: move o chamado para outra empresa. Muda quem enxerga o chamado e a marca dos e-mails; o portal pede confirmação.',
          ],
          atencao:
            'Prioridade: só o Leonardo altera (marcação "pode_alterar_prioridade" no cadastro, que só muda por SQL). Os demais, inclusive gestor e administrador, veem o texto "Somente o Leonardo (autorizado) altera a prioridade". Cliente abre como Baixa ou Normal: Alta e Urgente são decisão da equipe, depois da análise (se o cliente tentar outra coisa, o banco grava Normal, com 24 h úteis).',
        },
        {
          titulo: 'Conversas com o cliente',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'chat', n: 1, msgs: [{ autor: 'Assistente virtual', etiqueta: 'Automática', texto: 'Seu chamado está aguardando um retorno seu.' }, { autor: 'Maria', etiqueta: 'Cliente', texto: 'Segue em anexo.' }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Resposta', valor: 'Recebido! @Carlos pode validar o layout?', largo: true }] },
              { t: 'botoes', itens: [{ rotulo: 'Responder cliente', primario: true }] },
            ],
          },
          passos: [
            'Etiquetas: Cliente, Equipe ou Automática (aviso gerado pelo sistema a cada mudança de situação).',
            'Escreva e clique em Responder cliente: o cliente recebe e-mail. Escreva @Nome para chamar um colega; ele recebe e-mail se tiver acesso ao chamado.',
            'O cliente vê o seu nome em cada resposta, com a etiqueta "Equipe Real Life" ou "Equipe ÁgilMed".',
            'Reações: ☺+ abaixo da mensagem (👍 ❤️ 😂 😮 🙏 ✅). Uma por pessoa por mensagem; clicar de novo retira. O cliente também reage e vê quem reagiu. Reagir não muda situação, prazo nem estrelas e não gera e-mail.',
          ],
          atencao: 'Tudo o que você escreve aqui o cliente lê. Assuntos internos vão para Conversas (chat da equipe).',
        },
        {
          titulo: 'Etapas do atendimento',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'barra', rotulo: '50% · 1 de 2 · o cliente vê 100% (só etapas visíveis)', pct: 50 },
              { t: 'campos', n: 1, itens: [{ rotulo: 'Nova etapa', valor: 'Emissão do laudo' }, { rotulo: 'Só equipe', valor: '☐' }] },
              { t: 'checklist', n: 2, itens: [{ texto: 'Visita técnica · 👁 ↑ ↓ ✕', feito: true }, { texto: 'Revisão interna · 🔒 ↑ ↓ ✕' }] },
            ],
          },
          passos: [
            'Digite a etapa e clique em Adicionar. Marque "Só equipe" para esconder a etapa do cliente.',
            'Marque a caixa ao concluir. Duplo clique renomeia; 👁/🔒 mostra ou esconde; ↑ ↓ reordenam; ✕ remove (pede confirmação).',
          ],
          dica: 'O % é calculado pela quantidade de etapas concluídas. O cliente vê o % só das etapas visíveis. Em chamado Encerrado as etapas ficam travadas.',
        },
        {
          titulo: 'Quem vê, anexos e links',
          passos: [
            'Quem vê este chamado: "Só pessoas selecionadas" ou "Toda a empresa", com os usuários do cliente marcados. A equipe sempre vê tudo.',
            'Anexos: Selecionar arquivo, até 10 MB por arquivo. Abrir mostra numa nova aba; Baixar salva. Não há exclusão de anexo.',
            'Links de acesso: pastas compartilhadas ou sistemas, com Abrir, Editar e Remover.',
          ],
        },
        {
          titulo: 'Histórico e SLA',
          tela: {
            url: '/atendimento/…',
            blocos: [
              { t: 'stats', itens: [{ rotulo: 'Primeira resposta', valor: '1h20' }, { rotulo: 'Tempo até resolver', valor: 'em andamento' }, { rotulo: 'Espera do cliente', valor: '5h' }, { rotulo: 'Prazo', valor: 'pausado', tom: 'alerta' }] },
              { t: 'tabela', n: 1, colunas: ['Quando', 'Evento', 'Por'], linhas: [['14/10 09:02', 'Chamado aberto', 'Maria'], ['14/10 10:22', 'Situação: Aberto → Em atendimento', 'Ana'], ['15/10 14:00', 'SLA pausado', 'Sistema']] },
            ],
          },
          passos: [
            'A linha do tempo registra tudo: mudanças de situação, prioridade, responsável e empresa, anexos, links, mensagens, etapas, participantes, pausas do SLA, suspensões, cancelamentos e cobranças enviadas ao cliente, com data e autor.',
            'Nos detalhes do chamado, "Aberto por" mostra quem abriu (nome e e-mail) e "Atualização" mostra o último movimento registrado.',
          ],
          dica: 'Nesta tela, Primeira resposta e Tempo até resolver usam horas corridas. O Desempenho usa horas úteis.',
        },
        {
          titulo: 'Estrelas e avaliação do chamado',
          passos: [
            '"Avaliação do cliente" mostra a nota (Ruim, Bom, Excelente) e o comentário, ou até quando o cliente pode avaliar.',
            '"★ Estrelas deste chamado" mostra as estrelas pelo prazo e pela avaliação, e se estão Válidas, Suspensas (chamado reaberto) ou Estornadas. O atendente vê as dos próprios chamados; gestor e admin veem todas.',
            'Extensões de prazo (por troca de prioridade, ajuste manual ou tempo em Atendimento suspenso) ficam "Aguardando gestor". Só o Leonardo decide: escreve a justificativa e clica em Autorizar ou Recusar; também é o único que estorna ou restabelece estrelas, configura o programa, fecha o ano e registra o acompanhamento de avaliação ruim (marcação pode_decidir_estrelas no cadastro, que só muda por SQL). Gestores e administradores continuam vendo o painel individual da equipe e o reconhecimento do mês.',
          ],
        },
      ],
    },

    {
      id: 'sla',
      titulo: 'Regras de prazo (SLA)',
      rotas: [],
      slides: [
        {
          titulo: 'Prazo por prioridade',
          tela: {
            url: '/atendimento/prioridades',
            blocos: [{ t: 'tabela', colunas: ['Prioridade', 'Prazo'], linhas: [['Baixa', '48 h úteis (6 dias)'], ['Normal', '24 h úteis (3 dias)'], ['Alta', '8 h úteis (1 dia)'], ['Urgente', '4 h úteis']] }],
          },
          passos: [
            'Horas úteis: segunda a sexta, 08h–12h e 13h–17h, horário de Porto Velho (8 h por dia). Fim de semana, almoço, noite e feriados cadastrados não contam.',
            'Exemplo: Urgente aberto na sexta às 16h vence na segunda às 11h.',
            'O prazo é calculado na abertura. Trocar a prioridade recalcula mantendo as extensões já recebidas.',
          ],
        },
        {
          titulo: 'Pausa, retomada e encerramento automático',
          passos: [
            'Aguardando cliente: o prazo pausa. Ao sair, ele é estendido pelas horas úteis da espera. Chamado pausado nunca conta como atrasado.',
            'Se o cliente responder num chamado Aguardando cliente, o chamado volta sozinho para Em atendimento e o relógio volta a contar. Em Resolvido, a mensagem do cliente (um "obrigado", por exemplo) NÃO reabre nem suspende as estrelas: o cliente tem os botões "Sim, pode encerrar" (vai para Encerrado) e "Não, reabrir" (precisa dizer o que falta; volta para Em atendimento). Leia a conversa: se o cliente relatar problema sem clicar em reabrir, reabra você.',
            'Resolvido sem manifestação do cliente por 24 horas úteis vira Encerrado automaticamente (verificação de hora em hora).',
            'Encerrado não reabre: o cliente não consegue mais escrever nele e vê o botão "Abrir novo chamado sobre este assunto". O novo chamado nasce ligado ao anterior ("Continuação do chamado #N" na tela de atendimento), com prazo e avaliação próprios, sem mexer no SLA nem nas estrelas do original.',
            'Alerta amarelo "Próximo do prazo": aparece quando faltam poucas horas úteis (o gestor define quantas em Estrelas › Gestão).',
          ],
          atencao: 'Ao pausar, a mensagem automática ao cliente sai primeiro e a pausa vem em seguida: confira na linha do tempo se o pedido ao cliente ficou claro.',
        },
      ],
    },

    {
      id: 'prioridades',
      titulo: 'Fila de prioridades',
      rotas: ['/atendimento/prioridades'],
      slides: [
        {
          titulo: 'Qual chamado atender primeiro',
          tela: {
            url: '/atendimento/prioridades',
            blocos: [
              { t: 'topo', sobre: 'Atendimento', titulo: 'Prioridades e SLA', botoes: ['Agenda', 'Feriados', 'Quadro', 'Atualizar'] },
              { t: 'stats', n: 1, itens: [{ rotulo: 'Na fila', valor: '14' }, { rotulo: 'SLA atrasado', valor: '2', tom: 'ruim' }, { rotulo: 'Vencem em até 4h', valor: '3', tom: 'alerta' }, { rotulo: 'Aguardando cliente', valor: '6' }, { rotulo: 'No prazo (30 dias)', valor: '91%', tom: 'bom' }] },
              { t: 'botoes', n: 2, itens: [{ rotulo: 'Minha fila', primario: true }, { rotulo: 'Fila geral' }] },
              { t: 'tabela', n: 3, colunas: ['Ordem', 'Chamado', 'Área', 'Resp.', 'SLA'], linhas: [['1', '#121 Exames', 'Exames 1º de 3', 'Ana', 'Fora do prazo'], ['2', '#125 PGR', 'Seg. Trab. 1º de 4', 'Carlos', 'Vence em breve']], pilulas: 4 },
            ],
          },
          passos: [
            'Indicadores da fila e "Carga por responsável" (clique numa pessoa para ver a fila dela).',
            'Minha fila mostra só os seus chamados; Fila geral mostra todos. Filtre por atendente e área.',
            'Atenda de cima para baixo: Urgentes primeiro, depois os atrasados (maior atraso antes), depois o menor prazo restante, a prioridade e a data de abertura.',
          ],
          dica: 'Chamados Aguardando cliente ficam fora da fila, numa lista própria com o saldo de prazo. A tela se atualiza sozinha a cada 2 minutos.',
        },
      ],
    },

    {
      id: 'agenda',
      titulo: 'Agenda da equipe',
      rotas: ['/atendimento/agenda'],
      slides: [
        {
          titulo: 'Agenda semanal por atendente',
          tela: {
            url: '/atendimento/agenda',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Atendente', valor: 'Ana' }, { rotulo: 'Semana', valor: '← 19/10 a 23/10 →' }] },
              { t: 'stats', itens: [{ rotulo: 'Agendadas na semana (de 32h úteis)', valor: '9h' }, { rotulo: 'Prazos na semana', valor: '4' }, { rotulo: 'Atrasados', valor: '1', tom: 'ruim' }, { rotulo: 'Etapas pendentes', valor: '6' }] },
              { t: 'agenda', n: 2 },
              { t: 'botoes', n: 3, itens: [{ rotulo: '+ Compromisso', primario: true }] },
            ],
          },
          passos: [
            'Escolha o atendente e navegue pelas semanas (Hoje volta para a atual).',
            'Faixa “Com o atendente” no topo de cada dia: no dia de hoje aparece tudo o que está com a pessoa (atrasados em vermelho, em atendimento, abertos e aguardando cliente); nos demais dias, o que vence em breve (amarelo). Clique para abrir o chamado.',
            'Grade de segunda a sexta, 08h–17h: blocos verdes são compromissos; etiquetas ⏱ são prazos de chamados (vermelho atrasado, amarelo vence em breve); feriado aparece hachurado.',
            '+ Compromisso (ou clique num horário livre): título, dia, início, término e, se quiser, nº do chamado, local e observação.',
          ],
          dica: 'Abaixo da grade ficam os chamados da pessoa (atrasados, da semana, depois e aguardando cliente) com as etapas pendentes.',
          atencao: 'Atendente edita só a própria agenda; gestor e admin editam a de qualquer pessoa. A carga do dia conta só compromissos.',
        },
      ],
    },

    {
      id: 'feriados',
      titulo: 'Calendário de feriados',
      rotas: ['/atendimento/feriados'],
      slides: [
        {
          titulo: 'Cadastrar e remover feriados (gestor e admin)',
          tela: {
            url: '/atendimento/feriados',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Data', valor: '02/10/2026' }, { rotulo: 'Descrição', valor: 'Aniversário de Porto Velho' }, { rotulo: 'Tipo', valor: 'Municipal (Porto Velho)' }] },
              { t: 'botoes', itens: [{ rotulo: 'Cadastrar feriado', primario: true }] },
              { t: 'tabela', n: 2, colunas: ['Data', 'Feriado', 'Tipo', ''], linhas: [['12/10 · segunda', 'Nossa Senhora Aparecida', 'Nacional', 'Remover']] },
            ],
          },
          passos: [
            'Informe data, descrição e tipo (Nacional, Estadual RO, Municipal Porto Velho ou Recesso da empresa) e clique em Cadastrar feriado.',
            'Remover pede confirmação.',
          ],
          dica: 'Ao cadastrar, os chamados em andamento que passam por aquele dia têm o prazo estendido automaticamente, sem prejudicar as estrelas de ninguém.',
          atencao: 'Remover um feriado não encurta prazos já estendidos. Cadastre os feriados com antecedência. A equipe consulta; só gestor e admin cadastram.',
        },
      ],
    },

    {
      id: 'desempenho',
      titulo: 'Desempenho',
      rotas: ['/atendimento/desempenho', '/atendimento/relatorio-mensal', '/meu-desempenho'],
      slides: [
        {
          titulo: 'Indicadores da equipe',
          tela: {
            url: '/atendimento/desempenho',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Período', valor: 'Mês atual' }, { rotulo: 'Marca', valor: 'Todas' }, { rotulo: 'Área', valor: 'Todas' }] },
              { t: 'stats', itens: [{ rotulo: 'Concluídos', valor: '64' }, { rotulo: 'SLA cumprido', valor: '92%', tom: 'bom' }, { rotulo: '1ª resposta (mediana)', valor: '1,2h' }, { rotulo: 'Resolução (mediana)', valor: '9h' }, { rotulo: 'Reabertura', valor: '4%' }] },
              { t: 'tabela', n: 2, colunas: ['Atendente', 'Concluídos', 'SLA', '1ª resp.', 'Carteira', 'Atrasados'], linhas: [['Ana', '22', '95%', '0,8h', '5', '0'], ['Carlos', '18', '88%', '1,5h', '7', '1']] },
            ],
          },
          passos: [
            'Escolha o período, a marca, a área e a origem: clientes, internos (chamados da própria equipe) ou ambos.',
            'Passe o mouse no título das colunas para ver a definição. SLA verde a partir de 90% (meta interna), amarelo a partir de 75%.',
          ],
          dica: 'O chamado conta para o responsável atual. Tempos em horas úteis e pela mediana; mensagens automáticas não contam como 1ª resposta; a resolução desconta a espera do cliente.',
          atencao: 'Gestor e admin veem todos e podem detalhar cada atendente. O atendente vê só o próprio resultado.',
        },
        {
          titulo: 'Limite de chamados em andamento (gestor e admin)',
          texto:
            'Referência de carga igual para toda a equipe. Nesta primeira fase o portal só avisa; não impede ninguém de trabalhar.',
          tela: {
            url: '/atendimento/desempenho',
            blocos: [
              { t: 'tabela', n: 1, colunas: ['Atendente', 'Em andamento'], linhas: [['Ana', '6 de 5'], ['Carlos', '4 de 5']] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Limite por pessoa (vazio = desligado)', valor: '5' }] },
            ],
          },
          passos: [
            'No Desempenho, o quadro "Chamados em andamento por pessoa" mostra a carga atual de cada um. Quem passou do limite aparece em vermelho.',
            'Defina o número em "Limite por pessoa" e clique em Salvar limite. Vazio desliga o aviso (o contador continua). Só gestor e admin alteram, na tela e no banco.',
            'Conta só a situação Em atendimento com a pessoa como responsável. Aguardando cliente e Suspenso ficam fora porque já têm cobrança e revisão próprias.',
            'Quem passa do limite recebe um aviso e decide se continua. Chamado urgente nunca recebe o aviso.',
          ],
          dica: 'Escolha o número olhando a carga real das últimas semanas neste quadro. Uma fase 2 com bloqueio (urgente liberado e gestor atribuindo acima do limite com motivo) só entra depois de 2 a 4 semanas de dados e nova decisão.',
          atencao: 'O limite não muda prazo, SLA nem estrelas. Fique atento a chamados movidos para Aguardando cliente sem motivo real só para liberar vaga.',
        },
        {
          titulo: 'Relatório mensal de gestão (restrito à direção)',
          texto:
            'Todo dia 1º o portal gera o relatório do mês anterior: visão da equipe e uma ficha por pessoa com os mesmos indicadores desta tela, comparação com o mês anterior e com a mediana da equipe, pontos fortes, pontos de atenção, plano de ação e roteiro para a conversa individual.',
          passos: [
            'Só a direção (Leonardo Guerra e Priscila Vanzini) abre o relatório, pelo botão "🔒 Relatório mensal" desta tela. A liberação é feita no banco de dados; nem administrador libera pelo portal.',
            'Cada ponto citado mostra o dado e os números dos chamados que o comprovam. O relatório avalia resultados registrados no portal, não perfil, saúde ou motivação.',
            'Os dados de cada mês ficam congelados, como uma ata. Gerar de novo cria uma nova versão; refazer o texto da análise guarda o texto anterior. Toda abertura e todo PDF ficam registrados.',
            'O texto da análise pode ser escrito por IA a partir dos números. A IA recebe só números e códigos: sem nomes, clientes ou textos de mensagens.',
            'Diagnóstico detalhado (equipe e cada ficha): pendências no início e no fim do mês, chamados assumidos, concluídos por quem concluiu, transferências, reaberturas, 1ª resposta e resolução (mediana e P90), tempo total para o cliente, tempo na fila sem responsável, para onde foi o tempo (fila, com responsável, aguardando o cliente, suspenso por motivo), idade das pendências, vencidas e a vencer, participação na avaliação e suspensões longas para verificação. Sai a partir da linha do tempo de cada chamado (histórico de situação e de responsável).',
            'Relatórios gerados antes do diagnóstico não o têm: use "Gerar relatório do mês" para criar uma nova versão (a anterior continua guardada).',
            'No fim do relatório, "Como cada indicador é calculado" mostra a definição, a fórmula, a fonte e as limitações de cada número, e o que ainda não é medido (tempo de trabalho efetivo, jornada, férias, complexidade, metas, retrabalho confirmado) e o que precisa ser registrado para medir.',
            'Cadastros e metas (botão no relatório, só direção): Perfil de trabalho (função, equipe, gestor, início na função, jornada), Férias e ausências (só tipo e datas; não registre motivo de saúde) e Metas. Em Metas, o portal mostra a linha de base (média dos últimos 3 meses fechados com relatório) e propõe o melhor resultado desses meses; a direção aprova ou ajusta. A meta vale a partir do mês seguinte e, aprovada, não muda: para mudar, encerre e cadastre outra (o histórico fica guardado).',
          ],
          dica: 'O resultado de cada pessoa é conversado com ela na reunião individual do mês, com o plano de ação combinado em conjunto.',
          atencao: 'É apoio à decisão da gestão: nenhuma conclusão sobre uma pessoa é automática.',
        },
        {
          titulo: 'Devolutiva: liberar o relatório para a pessoa (direção)',
          passos: [
            'Em cada ficha do relatório mensal há o quadro "Devolutiva ao colaborador". Revise a ficha e clique em "Liberar para [nome]". Escolha se a análise escrita vai junto (síntese, pontos fortes, pontos de atenção e plano de ação) e, se quiser, escreva uma mensagem (ex.: data da conversa individual).',
            'O portal guarda uma cópia congelada do que foi liberado. O roteiro da conversa nunca vai para a pessoa. A pessoa recebe e-mail e vê um aviso azul no topo do portal.',
            'Junto com a ficha vão as PERGUNTAS para a pessoa responder — uma por ponto do roteiro, escritas para ela. Aparecem na ficha, em "Perguntas que vão para a pessoa responder", e vão mesmo que você escolha não enviar a análise escrita. O roteiro em si continua sendo só seu.',
            'As respostas dela aparecem no mesmo quadro da devolutiva, com a contagem ("4 de 6") e a data. Leia ANTES da conversa individual: é para isso que elas existem.',
            'O quadro mostra quando a pessoa abriu, quando deu ciência e a manifestação dela. Na "Visão por pessoa" há a coluna Devolutiva (não liberado, aguardando ciência ou ciência com a data).',
            'Antes da ciência dá para revogar ou liberar de novo (atualiza a cópia). Depois da ciência a cópia não muda: para corrigir, gere nova versão do relatório e libere de novo. Nada é apagado.',
            'Quando a pessoa registra a ciência, o portal monta o PDF do relatório fechado e guarda num balde privado. O quadro mostra "PDF guardado em ..." e o botão para baixar. Se a geração falhar (sem sinal, aba fechada), o botão vira "Guardar o PDF" e resolve na hora.',
            'Só a direção (quem tem acesso ao relatório de gestão) libera e revoga.',
          ],
        },
        {
          titulo: 'Meu desempenho: ler o relatório e dar ciência (toda a equipe)',
          tela: {
            url: '/meu-desempenho',
            blocos: [
              { t: 'botoes', n: 1, itens: [{ rotulo: 'Outubro de 2026 · aguardando ciência' }, { rotulo: 'Imprimir cópia', primario: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Manifestação (opcional)', valor: 'Concordo; no dia 12 o sistema ficou fora do ar.' }, { rotulo: 'Li o relatório e tomei ciência', valor: '☑' }] },
            ],
          },
          passos: [
            'Quando a direção libera o seu relatório, chega um e-mail e aparece um aviso azul no topo do portal. Clique em "Ler e registrar ciência" ou vá em Desempenho > "Meus relatórios mensais".',
            'Responda as perguntas do quadro "Suas respostas" — elas falam com você, não sobre você. Dá para guardar e voltar depois: "Guardar respostas" salva sem fechar nada.',
            'Leia a ficha, marque "Li o relatório e tomei ciência" e clique em "Registrar ciência". Se quiser, escreva a sua manifestação: concordância, discordância ou contexto. Ciência não significa concordância.',
            'A manifestação pode ir junto com a ciência ou ser acrescentada depois, uma vez. O que foi registrado não pode ser editado.',
            '"Imprimir cópia" gera a versão em papel/PDF com campos de assinatura (colaborador, direção e data).',
            '"Baixar o PDF guardado" aparece depois da ciência: é o arquivo que o portal gerou e guardou do relatório fechado, com as suas respostas e a sua manifestação. O link vale poucos minutos; peça de novo quando precisar.',
          ],
          atencao: 'Só você e a direção veem o seu relatório. Responder TODAS as perguntas é condição para registrar a ciência (decisão do Leonardo em 27/11/2026): com pergunta em branco o botão fica apagado e a tela diz quantas faltam. Depois da ciência, as respostas não mudam mais.',
        },
      ],
    },

    {
      id: 'estrelas',
      titulo: 'Programa de Estrelas',
      rotas: ['/estrelas'],
      slides: [
        {
          titulo: 'Como se ganham estrelas',
          tela: {
            url: '/estrelas',
            blocos: [
              menu('Estrelas'),
              { t: 'cartoes', n: 1, itens: [{ titulo: '★ Prazo', texto: '1 estrela por resolver dentro do prazo' }, { titulo: '★ Bom', texto: '+1 pela avaliação do cliente' }, { titulo: '★★ Excelente', texto: '+2 pela avaliação do cliente' }] },
              { t: 'botoes', n: 2, itens: [{ rotulo: 'Mensal', primario: true }, { rotulo: 'Anual' }, { rotulo: 'Meu painel' }, { rotulo: 'Reconhecimento do mês' }, { rotulo: 'Gestão do programa' }] },
            ],
          },
          passos: [
            'Até 3 estrelas por chamado: 1 por resolver dentro do prazo (no limite exato também conta) e até 2 pela avaliação de quem pediu. Ruim ou sem avaliação: +0. Nos chamados internos (empresa Real Life SSMA), quem avalia é o solicitante da equipe; ninguém avalia chamado em que é o responsável nem chamado cujas estrelas recebeu.',
            'Abas: Mensal (pódio e ranking do mês), Anual (estrelas acumuladas do ano; o vencedor só aparece quando a gestão revelar o resultado pelo índice final), Meu painel (seus chamados e estrelas, com a empresa de cada chamado — é ela que avaliou o seu atendimento), Clientes (estrelas das empresas clientes, Fase 1, só a equipe vê), Jornada (33 graus de maturidade por empresa cliente, só a equipe vê), Reconhecimento do mês e Gestão do programa (essas duas, só gestor e admin).',
            'Todo mês você recebe, da gestão, um e-mail individual de reconhecimento com os seus números do mês anterior (estrelas, chamados resolvidos, no prazo e avaliações). Ele nunca traz a sua posição no ano. Responder o e-mail fala direto com quem enviou.',
          ],
        },
        {
          titulo: 'Regras importantes',
          passos: [
            'As estrelas ficam com quem era responsável na resolução. Chamado resolvido sem responsável não gera estrelas.',
            'Reabertura suspende as estrelas; elas são recalculadas na nova resolução.',
            'Extensão de prazo sem mudança de status (ex.: troca de prioridade) só vale para as estrelas se o gestor autorizar. Pausas e feriados já entram autorizados.',
            'O bônus da avaliação entra no mês da resolução, não no mês em que o cliente avaliou.',
          ],
          dica: 'Quando você ganha estrelas ou sobe no ranking, aparece uma comemoração no topo da tela. A caixa "Efeitos visuais", na tela Estrelas, liga ou desliga as animações.',
        },
        {
          titulo: 'Gestão do programa (gestor e admin)',
          passos: [
            'Configuração: data inicial, prazo para o cliente avaliar (1 a 365 dias), alerta "Próximo do prazo", pesos das estrelas e Programa ativo. Toda alteração exige justificativa e fica na auditoria.',
            'Resultado do ano: o vencedor sai do índice final (40% estrelas do ano, 40% % no prazo, 20% nota do cliente ajustada ao número de avaliações; mínimo de 10 chamados resolvidos). O ano é civil (1/1 a 31/12), então salve a data de fechamento em janeiro. A partir dela aparece o botão verde "Revelar o resultado": só então o índice é calculado e a classificação fica congelada. Ninguém vê o vencedor antes, nem a gestão.',
            'Antes de revelar, decida todas as extensões de prazo pendentes do ano: com pendência, o sistema não deixa revelar. Até lá, as abas Mensal e Anual mostram só as estrelas acumuladas, sem medalhas no anual.',
            'Avaliações ruins: acompanhamento reservado, com a empresa que avaliou e o atendente. O gestor registra a ação tomada.',
            'Extensões de prazo pendentes: decida na tela do chamado, com justificativa.',
            'A quem são as estrelas de um chamado: procure pelo número, veja de quem elas são hoje e passe para quem resolveu de fato. Exige motivo e fica na auditoria. A quantidade de estrelas não muda, e o responsável pelo chamado também não.',
          ],
          atencao:
            'A estrela vai para quem era responsável NO MOMENTO DA RESOLUÇÃO, e isso fica congelado: trocar o responsável depois não move estrela nenhuma, e é assim de propósito. A correção, quando quem resolveu foi outra pessoa, é a transferência — explícita, com motivo e registrada.',
        },
        {
          titulo: 'Reconhecimento do mês (gestor e admin)',
          tela: {
            url: '/estrelas?aba=reconhecimento',
            blocos: [
              menu('Estrelas'),
              { t: 'botoes', n: 1, itens: [{ rotulo: 'Reconhecimento do mês', primario: true }] },
              { t: 'cartoes', n: 2, itens: [{ titulo: '🥇 1º · Destaque obrigatório', texto: 'Escreva um resultado que a pessoa reconheça como dela' }, { titulo: 'Demais · Destaque opcional', texto: 'Agradecimento com os números do mês' }, { titulo: 'Conversa pessoal', texto: 'Sem e-mail: avaliação Ruim ou atrasos' }] },
              { t: 'botoes', n: 3, itens: [{ rotulo: 'Salvar' }, { rotulo: 'Enviar e-mails prontos', primario: true }] },
            ],
          },
          passos: [
            'No 3º dia útil do mês (ou depois do fim do prazo para o cliente avaliar, se for mais tarde), o portal congela o ranking do mês anterior e avisa gestores e admins por e-mail. Avaliações que chegarem depois contam para o ano, mas não mudam os e-mails do mês.',
            'Cada pessoa aparece com posição (empate = mesma posição), números e o rascunho do e-mail. No pódio, o destaque do mês é obrigatório: abra "Chamados do mês" para ver os chamados, as avaliações e os comentários dos clientes.',
            'Quem teve avaliação Ruim ou mais chamados fora do prazo do que no prazo já vem como "Conversa pessoal" (sem e-mail). Você pode mudar para "Enviar e-mail" ou "Não enviar". Mês parcial (entrada, férias, afastamento): use "Inserir frase de mês parcial" e ajuste as datas, sem citar o motivo.',
            'Salve cada pessoa e clique em "Enviar e-mails prontos". Cada um recebe só o próprio e-mail, com o seu nome como remetente; as respostas vão para o seu e-mail. Enviado não pode mais ser alterado e fica registrado.',
            'Se o agendamento ainda não rodou e você precisar adiantar, use "Congelar agora" no mês desejado.',
          ],
          atencao: 'O e-mail mensal nunca traz posição ou estrelas acumuladas do ano: o resultado anual só é revelado no fechamento.',
          dica: 'Prefira destacar qualidade e casos difíceis, não volume. Ex.: "o chamado #493, que você resolveu em 2 horas e o cliente avaliou como Excelente".',
          link: { href: '/estrelas?aba=reconhecimento', rotulo: 'Abrir Reconhecimento do mês' },
        },
        {
          titulo: 'Estrelas dos clientes (Fase 1, só a equipe vê)',
          tela: {
            url: '/estrelas?aba=clientes',
            blocos: [
              menu('Estrelas'),
              { t: 'botoes', n: 1, itens: [{ rotulo: 'Clientes', primario: true }] },
              { t: 'cartoes', n: 2, itens: [{ titulo: '★ Resposta', texto: '+1 por responder "Aguardando cliente" em até 2 dias úteis' }, { titulo: '★ Avaliação', texto: '+1 por avaliar o chamado (qualquer nota)' }, { titulo: '★★ Renovação', texto: '+2 por pedir renovação de documento SST com mais de 60 dias de antecedência' }, { titulo: '★★ Certificados', texto: '+2 no mês com 90% ou mais dos certificados em dia' }] },
            ],
          },
          passos: [
            'A aba Clientes mostra, por empresa, as estrelas que o cliente ganha por se comportar como parceiro. É a Fase 1, de calibração: o cliente NÃO vê nada disso, nem no portal nem por e-mail.',
            'Critérios: responder em "Aguardando cliente" em até 2 dias úteis (+1); avaliar o chamado, com qualquer nota (+1); pedir renovação de Documento SST mais de 60 dias antes do prazo (+2, uma vez por documento); mês fechado com 90% ou mais dos certificados em dia (+2, só empresas com Certificados ou Treinamentos). Cobrança por falta de retorno aparece como indicador, sem estrela.',
            'Ficam fora: empresa interna, chamado cancelado, certificados de desligados e certificados com validade não informada.',
            'Clique em "Ver" para os eventos da empresa, com link para cada chamado. A tabela "Evolução mês a mês" mostra o ano escolhido.',
            'As estrelas são calculadas na hora a partir do portal. Só o Leonardo ajusta os pesos e estorna eventos, sempre com justificativa; mudar um peso recalcula todo o período, e o estorno pode ser desfeito.',
          ],
          atencao: 'Só conta a resposta que o cliente escreve no próprio chamado. Retorno por telefone ou WhatsApp não gera estrela para o cliente: sempre que possível, peça para ele responder pelo portal.',
          dica: 'A nota da avaliação nunca muda as estrelas do cliente (Ruim também vale +1). Assim ninguém tem motivo para inflar a nota que dá à equipe.',
          link: { href: '/estrelas?aba=clientes', rotulo: 'Abrir Estrelas dos clientes' },
        },
        {
          titulo: 'Jornada de Maturidade dos clientes',
          tela: {
            url: '/estrelas?aba=jornada',
            blocos: [
              menu('Estrelas'),
              { t: 'botoes', n: 1, itens: [{ rotulo: 'Jornada', primario: true }] },
              { t: 'cartoes', n: 2, itens: [{ titulo: 'Fase 1 · Fundação legal', texto: 'Graus 1 a 7' }, { titulo: 'Fase 2 · Estruturação', texto: 'Graus 8 a 14' }, { titulo: 'Fase 3 · Controle', texto: 'Graus 15 a 21' }, { titulo: 'Fase 4 · Cultura', texto: 'Graus 22 a 28' }, { titulo: 'Fase 5 · Excelência', texto: 'Graus 29 a 33' }] },
            ],
          },
          passos: [
            'Cada empresa cliente percorre 33 graus em 5 fases, cobrindo o que a Real Life e a ÁgilMed entregam.',
            'Graus automáticos: PGR, PCMSO, laudos, licença do Corpo de Bombeiros e ambiental, ergonomia e qualidade do ar (Documentos SST vigentes), CIPA, brigada e 90% dos certificados em dia, EPI, inspeções, nenhum documento vencido e parceria (estrelas). Documento vencido derruba o grau na hora.',
            'Os demais graus esperam o responsável técnico, que registra Cumprido, Não se aplica ou Em aberto, sempre com justificativa e, se quiser, uma data de validade. A decisão do RT vale sobre o cálculo automático; Desfazer devolve o grau ao cálculo, e nada é apagado.',
            'A fase atual é a primeira fase com algum grau em aberto. Clique em Ver para os 33 graus da empresa, com o motivo de cada situação.',
            'Validar um grau em várias empresas (ex.: graus 3 e 4): no seletor ao lado da busca, escolha "Validar grau N". Aparecem todas as empresas desse grau; preencha a justificativa (e a validade, se houver) uma vez e clique em Cumprido, Não se aplica ou Em aberto em cada empresa. Cada clique é uma decisão própria daquela empresa, com registro.',
            'No dia a dia: cadastre todo documento entregue em Documentos SST (tipo certo e vencimento, inclusive licença dos Bombeiros, licença ambiental, PMOC e QAI); registre certificados com validade e marque desligados; use EPI e Inspeções; peça ao cliente que responda pelo portal; evidência que não cabe no portal vai anexada ao chamado, avisando o Leonardo para validar.',
            'O guia completo, com os 33 graus e como cada um conta, fica no topo da aba Jornada, em "Como funciona a Jornada".',
            'Página do cliente: o cliente vê a jornada da empresa dele em "Sua Jornada" (menu do cliente) só depois que o Leonardo clicar em "Liberar para os clientes" na aba Jornada. Antes de liberar, use "Ver como o cliente" em cada empresa. O cliente nunca vê outras empresas nem as justificativas do RT; grau que espera o RT aparece como "Em avaliação", e os botões "Pedir ajuda" abrem chamado já preenchido com o grau. Em "Seus selos", cada fase concluída dá um selo (5 no total); os próximos aparecem em cinza.',
          ],
          atencao: 'O grau mede maturidade da gestão e nunca atesta conformidade com as NRs. Licenças e laudos novos (PMOC, análise do ar) precisam ser cadastrados em Documentos SST para contar.',
          link: { href: '/estrelas?aba=jornada', rotulo: 'Abrir Jornada dos clientes' },
        },
      ],
    },

    {
      id: 'abrir-para-cliente',
      titulo: 'Abrir chamado para um cliente',
      rotas: ['/chamados/novo', '/chamados'],
      slides: [
        {
          titulo: 'Registrar um pedido recebido por telefone, e-mail ou WhatsApp',
          tela: {
            url: '/chamados/novo',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Empresa', valor: 'Empresa A', obrigatorio: true }, { rotulo: 'Solicitante (quem do cliente pediu)', valor: 'Maria Souza', obrigatorio: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Categoria', valor: 'Exames', obrigatorio: true }, { rotulo: 'Assunto', valor: 'Agendar periódicos', obrigatorio: true }, { rotulo: 'Descrição', valor: 'Pedido recebido por telefone…', largo: true }] },
              { t: 'opcoes', n: 3, itens: [{ rotulo: 'Baixa' }, { rotulo: 'Normal', ativo: true }, { rotulo: 'Alta' }, { rotulo: 'Urgente' }] },
            ],
          },
          passos: [
            'Em Chamados, clique em "Abrir chamado para um cliente", escolha a empresa e o Solicitante: o usuário do cliente que fez o pedido. É ele quem acompanha e avalia o atendimento.',
            'Preencha categoria, assunto e descrição, como o cliente faria. Cite a origem do pedido (telefone, e-mail, reunião).',
            'Escolha a prioridade e, se quiser, marque os usuários do cliente que devem acompanhar. Sem ninguém marcado, o chamado fica visível para toda a empresa.',
          ],
          dica: 'Todo pedido de cliente deve virar chamado: é o que garante prazo, histórico e indicador. Na lista de Chamados, a linha abre a visão do cliente; para atender, use o Quadro.',
        },
      ],
    },

    {
      id: 'colaboradores',
      titulo: 'Colaboradores',
      rotas: ['/colaboradores'],
      slides: [
        {
          titulo: 'O cadastro de pessoas das empresas',
          texto:
            'Até aqui o portal não tinha cadastro de pessoas: o nome era digitado em cada certificado e o agrupamento saía da regra de empresa + nome normalizado, ou do CPF quando havia. Esta tela é esse cadastro (supabase/colaboradores.sql).',
          tela: {
            url: '/colaboradores',
            blocos: [
              menu('Colaboradores'),
              { t: 'topo', sobre: 'Cadastro', titulo: 'Colaboradores', botoes: ['Novo colaborador'] },
              { t: 'tabela', n: 1, colunas: ['Nome', 'CPF', 'Matrícula', 'Função', 'Empresa', 'Situação'], linhas: [['Marcos Pereira da Luz', '104.•••.•••-00', '1042', 'Pedreiro', 'Construtora exemplo', 'Ativo'], ['Ana Cláudia Ribeiro', '228.•••.•••-11', '1088', 'Auxiliar de produção', 'Construtora exemplo', 'Afastado']], pilulas: 5 },
            ],
          },
          passos: [
            'A tabela nasceu preenchida pela carga inicial do SQL, a partir dos certificados existentes: uma pessoa por empresa, reconhecida pelo CPF quando ele existe e pelo nome normalizado quando não.',
            'A equipe interna vê todas as empresas e escolhe a empresa no filtro; o cliente só vê a dele, pela RLS (pode_gerir_colaboradores).',
            'Ninguém apaga pessoa pelo portal: não existe política de DELETE. Quem saiu é marcado em Certificados, como já era.',
          ],
          atencao: 'Situação aqui é só "ativo" ou "afastado". Desligado continua vindo de colaboradores_desligados, para não existirem duas respostas sobre quem saiu da empresa.',
          dica: 'O CPF passa pelo dígito verificador antes de salvar. CPF errado junta ou separa a pessoa errada nos certificados, então vale barrar na entrada.',
          link: { href: '/colaboradores', rotulo: 'Abrir Colaboradores' },
        },
        {
          titulo: 'Locais de trabalho e o encarregado',
          texto:
            'locais_trabalho é o segundo nível dentro do CNPJ (supabase/locais-trabalho.sql). colaboradores.local_id aponta para ela; epi_entregas.local_nome congela o nome na hora da entrega. colaboradores.entrega_epi marca quem pode aparecer como responsável.',
          tela: {
            url: '/colaboradores/locais',
            blocos: [
              menu('Colaboradores'),
              { t: 'topo', sobre: 'Cadastros', titulo: 'Locais de trabalho', botoes: ['Novo local'] },
              { t: 'tabela', n: 1, colunas: ['Local', 'Tipo', 'CNO', 'Pessoas'], linhas: [['Obra Jardins', 'obra', '123456789012', '14']] },
            ],
          },
          passos: [
            'O campo "Local de trabalho" do colaborador vira select quando há locais cadastrados; sem nenhum, continua texto livre em local_trabalho. Os dois convivem, e a ficha prefere o do cadastro.',
            'Na entrega, entregue_por_colaborador_id guarda o encarregado e entregue_por_nome congela o nome dele. entregue_por continua sendo quem digitou.',
            'O índice único é (empresa_id, lower(nome)): tentar repetir o mesmo local devolve 23505, e a tela traduz isso em texto.',
          ],
          atencao: 'Local não tem DELETE: a política é só select/insert/update. Lugar encerrado vira ativo = false, porque ele faz parte de fichas já assinadas.',
          link: { href: '/colaboradores/locais', rotulo: 'Abrir os Locais' },
        },
      ],
    },

    {
      id: 'epi',
      titulo: 'EPI · Entregas',
      rotas: ['/epi'],
      slides: [
        {
          titulo: 'A entrega e a assinatura (supabase/epi-entregas.sql)',
          texto:
            'epi_entregas é o ato; epi_entregas_itens são os equipamentos dele. Nome, CA e vida útil são copiados para o item na hora da entrega: o cadastro muda, e a ficha precisa dizer o que saiu do almoxarifado naquele dia.',
          tela: {
            url: '/epi',
            blocos: [
              menu('EPI'),
              { t: 'topo', sobre: 'EPI', titulo: 'Entregas', botoes: ['Nova entrega'] },
              { t: 'tabela', n: 1, colunas: ['Trabalhador', 'Equipamento', 'Entrega', 'Troca', 'Situação'], linhas: [['Marcos Pereira da Luz', 'Luva de vaqueta · CA 41385', '17/11 08:40', '17/02/2027', 'Assinada'], ['Ana Cláudia Ribeiro', 'Óculos · CA 28976', '17/11 08:52', '17/05/2027', 'Aguardando assinatura']], pilulas: 4 },
            ],
          },
          passos: [
            'A assinatura é por link: cada entrega nasce com um token de 16 bytes. A página /assinar-epi/<token> não exige login e passa por /api/publico/assinatura-epi, com a chave de serviço — não existe política para anônimo nas tabelas.',
            'A rota exige o CPF do colaborador para assinar, limita tentativas por token, recusa assinar duas vezes e recusa entrega cancelada. Grava horário, IP e aparelho.',
            'A foto vai para o balde privado epi-fotos, sob a pasta do id da empresa; a política de storage usa a mesma regra de acesso das entregas. A tela reduz para 900 px e 70% de qualidade antes de subir.',
            'O gatilho do banco devolve todos os campos ao valor antigo em qualquer update: a entrega não se edita. Só assinatura e cancelamento mudam de estado.',
          ],
          atencao: 'O termo que o trabalhador aceita está em lib/epiTermo.ts e ainda não passou por revisão jurídica. É o texto que a empresa apresenta numa reclamatória.',
          dica: 'O QR é gerado no navegador pela biblioteca qrcode, a primeira dependência nova do portal desde o começo. Sem ela, o link teria que ser digitado ou enviado por e-mail.',
          link: { href: '/epi', rotulo: 'Abrir Entregas' },
        },
        {
          titulo: 'Ficha da NR-06 e cancelamento',
          texto:
            'A ficha (/epi/ficha) monta uma folha por trabalhador a partir das entregas não canceladas, com os itens, a foto e o horário da assinatura. A impressão usa @page A4 e uma ficha por página.',
          tela: {
            url: '/epi/ficha',
            blocos: [
              menu('EPI'),
              { t: 'topo', sobre: 'EPI', titulo: 'Ficha de entrega', botoes: ['Imprimir'] },
              { t: 'tabela', n: 1, colunas: ['Entrega', 'Equipamento', 'CA', 'Trocar até', 'Assinatura'], linhas: [['17/11 08:40', 'Luva de vaqueta · G', '41385', '17/02/2027', 'assinado 17/11 08:42'], ['02/09 14:10', 'Botina de segurança', '48413', '02/03/2027', 'sem assinatura']] },
            ],
          },
          passos: [
            'As fotos vêm do balde privado por link assinado de uma hora, gerado em lote (createSignedUrls) só para as entregas que estão na tela.',
            'Nada de reticências na ficha: os campos quebram linha e a altura acompanha. Ficha com nome ou equipamento cortado não serve como documento.',
            'Cancelar é a única saída para uma entrega errada, porque ela não se edita nem se apaga. O motivo e o autor ficam gravados, e a entrega sai da ficha.',
          ],
          atencao: 'O que está na ficha é o que o banco guardou na entrega: CA e prazo congelados naquele dia, não o que o cadastro do EPI diz hoje.',
          link: { href: '/epi/ficha', rotulo: 'Abrir a Ficha' },
        },
        {
          titulo: 'Baixa, reversão e o histórico da entrega',
          texto:
            'supabase/epi-devolucao.sql dá baixa por item (devolvido_em, devolucao_motivo) e grava toda alteração em epi_entregas_alteracoes, com autor, valor antes e depois e se foi depois da assinatura.',
          tela: {
            url: '/epi',
            blocos: [
              menu('EPI'),
              { t: 'topo', sobre: 'EPI', titulo: 'Editar / dar baixa', botoes: ['Salvar'] },
              { t: 'tabela', n: 1, colunas: ['Campo', 'Antes', 'Depois'], linhas: [['trocar_ate', '15/02/2027', '28/02/2027'], ['devolucao', '', '17/11/2026 · devolucao']] },
            ],
          },
          passos: [
            'O gatilho dos itens congela nome, CA, vida útil e quantidade mesmo no UPDATE. O que o portal deixa alterar é prazo, previsão, motivo, complemento e observação.',
            'A entrega passou a aceitar correção de entregue_em e observacoes. Empresa, trabalhador, foto, token e assinatura continuam imutáveis.',
            'A baixa grava o dia informado às 12h de Brasília: data pura viraria o dia anterior no fuso.',
          ],
          atencao: 'Editar entrega assinada é permitido de propósito, mas nunca em silêncio: apos_assinatura fica verdadeiro no histórico e o painel avisa antes.',
          link: { href: '/epi', rotulo: 'Abrir as Entregas' },
        },
        {
          titulo: 'Painel de EPI',
          texto:
            'A tela /epi/painel soma no navegador as entregas que ela já carrega — nenhuma agregação nova no banco. Com centenas de entregas por empresa isso responde mais rápido que ir e voltar ao servidor, e o filtro de período muda na hora.',
          tela: {
            url: '/epi/painel',
            blocos: [
              menu('EPI'),
              { t: 'topo', sobre: 'EPI', titulo: 'Painel' },
              { t: 'stats', n: 1, itens: [{ rotulo: 'Entregas no período', valor: '34' }, { rotulo: 'Com troca vencida', valor: '5' }] },
            ],
          },
          passos: [
            'Gráficos em lib/graficos.tsx (Rosca e Barras), SVG puro nos tokens do sistema visual — sem biblioteca de gráfico.',
            '"Em uso" ignora o filtro de período de propósito: o prazo de troca vale para tudo que está com as pessoas hoje.',
            'Entrega cancelada não entra em conta nenhuma, porque ela não aconteceu.',
          ],
          atencao: 'O limite da consulta é 2000 entregas. Quando alguma empresa passar disso, os números começam a mentir pelo corte e será hora de agregar no banco.',
          link: { href: '/epi/painel', rotulo: 'Abrir o Painel' },
        },
        {
          titulo: 'Estoque: gatilhos e bloqueio',
          texto:
            'supabase/epi-estoque.sql dá a epis estoque, estoque_minimo e foto_path, e a empresas a marcação epi_bloquear_sem_estoque. A conta é feita por gatilho, não pela tela.',
          tela: {
            url: '/epi/equipamentos',
            blocos: [
              menu('EPI'),
              { t: 'topo', sobre: 'EPI', titulo: "Configuração de EPI's" },
              { t: 'tabela', n: 1, colunas: ['Equipamento', 'Estoque', 'Estoque mínimo'], linhas: [['41385 - LUVA DE VAQUETA', '12', '5']] },
            ],
          },
          passos: [
            'epi_estoque_na_entrega desconta no INSERT do item e recusa quando a empresa bloqueia e falta quantidade.',
            'epi_estoque_no_cancelamento devolve ao estoque quando a entrega é cancelada: ela não aconteceu.',
            'Devolução não devolve ao estoque de propósito — se quiser recontar, é na tela, não no gatilho.',
          ],
          atencao: 'Estoque negativo é permitido com o bloqueio desligado. Quem não controla estoque de verdade não pode ser impedido de registrar uma entrega que aconteceu.',
          link: { href: '/epi/equipamentos', rotulo: 'Abrir a Configuração' },
        },
      ],
    },

    {
      id: 'epi-equipamentos',
      titulo: 'EPI · Equipamentos',
      rotas: ['/epi/equipamentos'],
      slides: [
        {
          titulo: 'Cadastro de equipamentos (supabase/epis.sql)',
          texto:
            'Primeira tela do módulo de EPI. O equipamento é da empresa, com CA, validade do CA e vida útil em dias; a entrega (ainda a construir) vai puxar daqui o CA e o prazo da próxima troca.',
          tela: {
            url: '/epi/equipamentos',
            blocos: [
              menu('EPI'),
              { t: 'topo', sobre: 'EPI', titulo: 'Equipamentos', botoes: ['Novo equipamento'] },
              { t: 'tabela', n: 1, colunas: ['Equipamento', 'CA', 'Validade do CA', 'Troca a cada', 'Empresa', 'Situação'], linhas: [['Luva de vaqueta · G', '41385', '30/06/2027', '3 meses', 'Construtora exemplo', 'No prazo'], ['Óculos de proteção', '28976', '10/01/2027', '6 meses', 'Construtora exemplo', 'Vence em 54 d']], pilulas: 5 },
            ],
          },
          passos: [
            'Tipo "epi" exige CA — a tela barra o salvamento sem ele. Tipo "outros" é para fardamento e uniforme, que entram na mesma entrega e não têm CA.',
            'A chave única é empresa + nome + complemento + CA: "luva vaqueta P" e "luva vaqueta G" são dois cadastros, de propósito.',
            'Ninguém apaga equipamento: sem política de DELETE. O que saiu de linha vai para ativo = false e some das listas de entrega, sem sumir do histórico.',
            'Estoque e kit por função ficaram de fora desta etapa, de propósito. A primeira entrega precisa de equipamento com CA e prazo; saldo de almoxarifado é outro problema.',
          ],
          atencao: 'A aba EPI ainda não é cobrada como módulo. Quando a entrega estiver pronta, ligar em MODULO_DA_ROTA e na vitrine, como os outros.',
          dica: 'O aviso de CA é de 60 dias (DIAS_AVISO_CA na tela). É tempo de comprar e trocar antes de o certificado cair.',
          link: { href: '/epi/equipamentos', rotulo: 'Abrir Equipamentos' },
        },
      ],
    },

    {
      id: 'certificados',
      titulo: 'Certificados',
      rotas: ['/certificados'],
      slides: [
        {
          titulo: 'Cadastrar um certificado',
          tela: {
            url: '/certificados',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Empresa', valor: 'Empresa A', obrigatorio: true }, { rotulo: 'Colaborador', valor: 'João Lima', obrigatorio: true }, { rotulo: 'Função', valor: 'Eletricista' }, { rotulo: 'E-mail do colaborador', valor: 'joao@empresa.com.br' }, { rotulo: 'Curso no EAD', valor: 'NR-10 BÁSICO' }] },
              { t: 'opcoes', n: 2, itens: [{ rotulo: 'Plataforma (EAD)', desc: 'Atualiza sozinho todo dia', ativo: true }, { rotulo: 'Presencial (manual)', desc: 'Etapa e % informados' }] },
              { t: 'campos', n: 3, itens: [{ rotulo: 'Tipo', valor: 'NR-10', obrigatorio: true }, { rotulo: 'Emissão', valor: '10/10/2026' }, { rotulo: 'Validade', valor: '10/10/2028' }, { rotulo: 'Link do certificado', valor: 'https://...' }] },
              { t: 'botoes', itens: [{ rotulo: 'Registrar certificado', primario: true }] },
            ],
          },
          passos: [
            'Clique em "+ Novo certificado" no topo da página: o formulário abre na lateral, sem tirar a lista da tela. Esc ou Cancelar fecham sem salvar.',
            'Empresa, colaborador, função, e-mail e curso no EAD. Escolha a empresa primeiro: ao digitar o nome, aparecem os colaboradores dela que já têm certificado; clique no nome para preencher função e e-mail do cadastro. O e-mail é a chave para buscar o progresso na plataforma.',
            'Origem do progresso: Plataforma (EAD) atualiza sozinha toda manhã; Presencial (manual) pede etapa (Agendado, Em andamento, Concluído) e %.',
            'Tipo, emissão, validade, observações e link do certificado. O link precisa ser um endereço da internet (https://...); anotação como "mais relatório fotográfico" vai em Observações. Link gravado errado aparece em vermelho na lista como "Link inválido: corrija". Se o certificado não tem prazo, marque "Este certificado não vence": ele vai para Sem vencimento, e não para Validade não informada. A lista de tipos tem as NRs com treinamento (NR-01, 06, 10, 11, 12, 13, 17, 18, 20, 26, 31, 32, 33, 34 e 35), Brigada, CIPA, Primeiros Socorros e ASO. O tipo vem sozinho pelo Curso no EAD: se o curso tem tipo na lista, ele é escolhido; se não tem, o campo mostra "Pelo curso: <nome do curso>" e é esse nome que aparece na lista, na planilha, na Análise mensal e nos e-mails. Certificado antigo que estava em "Outro" já abre com o tipo certo: é só salvar. Clique em Registrar certificado.',
          ],
          atencao: 'Sem a data de validade, o certificado não entra nos alertas de vencimento nem no Boletim de Antecedência. Deixe a validade em branco sem marcar "não vence" só quando a data realmente não for conhecida: ele aparece como Validade não informada, uma pendência a corrigir.',
        },
        {
          titulo: 'Acompanhar vencimentos',
          passos: [
            'Validade dos certificados: Vencidos, Vencem em até 90 dias (com quantos em até 30), Em dia (mais de 90 dias), Sem vencimento, Validade não informada e, quando houver, Histórico (substituído). Cada certificado entra em uma só faixa, então os cartões somam o total. Clique num cartão para filtrar a lista.',
            'Histórico (substituído): pode cadastrar certificados antigos, já renovados, para guardar o histórico. O portal reconhece sozinho: quando a mesma pessoa (mesmo nome, na mesma empresa) tem outro certificado do mesmo curso com emissão mais nova, o antigo vira "Substituído · renovado em dd/mm/aaaa". Ele não vira linha da lista: fica dentro do cadastro do atual (botão "↺ N anteriores" na linha e seção "Histórico deste certificado" no painel de edição, com o link e "Abrir"); só aparece como linha com o filtro/cartão "Histórico". Não conta como vencido nem a vencer, não entra no Boletim de Antecedência e não soma nos cartões do Painel. Sem emissão, a comparação usa a validade; datas iguais não substituem.',
            'CPF do colaborador: o cadastro do certificado tem o campo CPF. Com ele, o portal junta todos os certificados da mesma pessoa na mesma empresa, mesmo com o nome escrito de formas diferentes (ex.: "Pedro Luis" e "Pedro Luis Fregadolli"): histórico, "Por colaborador" e desligamento passam a valer para a pessoa. Ao escolher um colaborador já cadastrado na lista de sugestões, o CPF vem junto. Sem CPF, vale o nome. A busca também acha pelo CPF (com ou sem pontos).',
            'Reciclagem (novo certificado): abra o certificado atual (⋯ > Editar) e clique em "+ Lançar novo certificado". Pessoa e curso já vêm preenchidos; informe emissão, validade e link e salve. O novo vira o atual e o anterior vai para o histórico do cadastro, sem apagar nada. Não sobrescreva a emissão do atual para registrar uma reciclagem: assim o certificado antigo se perde. Editar a emissão serve só para corrigir erro de digitação.',
            'Treinamento: concluídos (100%), em andamento, não iniciados e sem dados de progresso. É outra régua, independente da validade; também filtra ao clicar.',
            'Concluído no EAD aguardando certificado: quem chegou a 100% no Maestrus e ainda não tem o certificado atualizado (sem emissão/validade/arquivo, ou a matrícula concluída começou depois da emissão registrada) vai para o topo da lista, com a linha verde piscando e "Concluído · atualizar certificado". Em "Por colaborador", a pessoa sobe para o início. O chip "concluídos no EAD aguardando certificado" (a linha Treinamento só aparece para a equipe) e o filtro de Situação mostram só esses. O cliente vê "Pedir reciclagem" nos certificados vencidos ou que vencem em até 90 dias: abre chamado de Treinamentos já preenchido. Para parar de piscar, emita o certificado e lance a nova emissão, validade e arquivo. Presencial, histórico e desligado não entram.',
            'Aba Certificados: busca (colaborador, função, e-mail ou curso, sem ligar para acento ou ordem), empresa, situação, "Mais filtros" (tipo, origem, mês) e Limpar. "Por colaborador" agrupa os cursos de cada pessoa. A lista mostra 25 por página; "‹ Anterior" e "Próxima ›" ficam no topo e no fim da lista. A tela carrega todos os certificados cadastrados, sem o antigo limite de 1.000 registros; com muitos certificados ela pode levar alguns segundos a mais para abrir.',
            'Menu ⋯ em cada linha: Editar abre o formulário lateral; Remover pede confirmação antes de apagar.',
            'Colaborador desligado: no menu ⋯ da linha ou no cabeçalho da pessoa em "Por colaborador", clique em "Marcar como desligado", informe a data (vem com hoje) e, se quiser, o motivo, e confirme. Os certificados dessa pessoa somem da lista, dos cartões, da Análise mensal, do Painel, do Boletim de Antecedência, da tela e do aviso de Treinamentos (e ela deixa de ser procurada no EAD). Nada é apagado: marque "Mostrar desligados" para vê-los com a pílula cinza "Desligado em dd/mm/aaaa". "Editar desligamento" corrige a data ou o motivo. "Reativar (recontratado)" faz os certificados voltarem a contar (os vencidos aparecem como vencidos e voltam aos avisos); o desligamento anterior fica guardado como histórico. Se a pessoa sair de novo, marque outra vez. Na recontratação, avalie com o cliente quais treinamentos ainda valem ou precisam ser refeitos: o portal só mostra as datas, não decide o aproveitamento. O desligamento vale acima do Histórico. O cliente também pode marcar e reativar, só nas empresas dele. A pessoa é reconhecida pelo nome na empresa (acento, maiúsculas e espaços não importam), a mesma regra do Histórico.',
            'Treinamento que não será realizado novamente: em Editar certificado, marque "O treinamento não será realizado novamente", escolha o motivo (atividade não é mais executada, solicitação do cliente ou outro) e, se quiser, um detalhe. O certificado fica no cadastro, na faixa cinza "Não serão renovados" (com cartão e filtro próprios), e sai de vencidos e a vencer, do Painel, do Boletim de Antecedência e do botão "Pedir reciclagem" do cliente. Para voltar a contar, desmarque. Depende do SQL supabase/certificados-nao-renovar.sql; sem ele a opção não aparece.',
            'Tempo de estudo no EAD (Certificados e Treinamentos): a leitura do EAD abre o relatório de desempenho de cada matrícula iniciada no Maestrus e guarda o tempo total das aulas online (igual à "Frequência Total") e o tempo por dia. Aparece abaixo do progresso, com um relógio, como "8h47 no EAD · 28/10: 7h58"; clique para ver dia a dia. O cliente vê o mesmo, só dos colaboradores dele. O Maestrus guarda o tempo por aula, não por acesso: cada aula conta no dia em que foi finalizada e a aula em andamento conta no dia da última atividade (uma aula começada num dia e terminada no outro conta toda no dia em que terminou). Concluído e já lido não é relido. Se a leitura apertar no tempo, o restante fica para a próxima, sem apagar o tempo já gravado. O CSV traz as colunas "Tempo no EAD" e "Tempo por dia no EAD". Depende do SQL supabase/treinamentos-tempo-por-dia.sql.',
            'Atualizar progresso do EAD com uma empresa escolhida no filtro: lê só os colaboradores dessa empresa (mais rápido, e o tempo de estudo entra na mesma hora). Sem empresa escolhida, lê todos os clientes; nesse caso o tempo de estudo pode ficar para a leitura das 06h40.',
            '⤓ Exportar baixa a lista filtrada em CSV (abre no Excel).',
            'Aba Análise mensal: o Painel por tipo e mês completo (lançados, 100%, presenciais, sem data de emissão e a matriz). O mês atual vem destacado e a cor mais forte indica mais certificados; clique num número para ver esses certificados na lista.',
            'Toda segunda-feira o Boletim de Antecedência é enviado por e-mail aos clientes e à equipe com o que vence em 90, 30 e 7 dias.',
          ],
          dica: '"Sem data de emissão" (Análise mensal) não é o mesmo que "Validade não informada" (cartões): um fala da emissão, o outro do vencimento. Para o Histórico funcionar, escreva o nome do colaborador igual nos dois cadastros (acento e maiúsculas não importam) e deixe claro no curso o que muda dentro da NR: NR-10 Básico x SEP, NR-33/35 Supervisor, nível da NR-20, equipamento da NR-11 e máquina da NR-12. Na dúvida, o portal NÃO junta: o antigo continua aparecendo como vencido.',
        },
      ],
    },

    {
      id: 'documentos',
      titulo: 'Documentos SST',
      rotas: ['/documentos'],
      slides: [
        {
          titulo: 'Cadastrar um documento',
          texto: 'Controle de PGR, PCMSO, AET, AEP, LTCAT, laudos, PCA, PPR e outros tipos, por empresa e unidade.',
          tela: {
            url: '/documentos',
            blocos: [
              menu('Documentos SST'),
              { t: 'topo', sobre: 'Todos os clientes', titulo: 'Documentos SST', botoes: ['Exportar', '+ Novo tipo de documento', '+ Novo documento'] },
              { t: 'campos', n: 1, itens: [{ rotulo: 'Empresa', valor: 'Empresa A', obrigatorio: true }, { rotulo: 'Unidade / contrato', valor: 'Matriz' }, { rotulo: 'Tipo', valor: 'PGR', obrigatorio: true }, { rotulo: 'Versão', valor: 'Rev. 02' }, { rotulo: 'Título', valor: 'PGR — Unidade Porto Velho', largo: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Emissão', valor: '20/11/2025' }, { rotulo: 'Vencimento', valor: '20/11/2027' }, { rotulo: 'Próxima revisão', valor: '20/11/2026' }] },
              { t: 'campos', n: 3, itens: [{ rotulo: 'Responsável pelo acompanhamento', valor: 'Ana' }, { rotulo: 'Responsável técnico', valor: 'Nome · CREA' }, { rotulo: 'Link do documento assinado', valor: 'https://...', largo: true }] },
              { t: 'botoes', itens: [{ rotulo: 'Cadastrar documento', primario: true }] },
            ],
          },
          passos: [
            'Clique em "+ Novo documento". Empresa, unidade/contrato/estabelecimento (diferencia documentos da mesma empresa), tipo, versão e título.',
            'Datas: emissão, vencimento e próxima revisão são campos separados. Se o documento não tem vencimento fixo, marque "Não possui vencimento fixo" e programe a revisão.',
            'Responsável pelo acompanhamento (quem da equipe providencia a renovação), responsável técnico (quem elaborou), link do documento assinado (SharePoint, Drive...) e observações.',
            'Alertas antes do prazo: marque 90, 60, 30, 15 e/ou 7 dias. Valem para o vencimento e para a revisão programada.',
            'Mudou o processo, a função, o ambiente ou o número de trabalhadores? Marque "Revisão pendente por alteração das condições" e escreva o que mudou.',
          ],
          atencao: 'Não existe validade automática por tipo: cada documento segue o critério dele. A data cadastrada não garante que o conteúdo continua atualizado.',
        },
        {
          titulo: 'Acompanhar prazos e assinaturas',
          passos: [
            'Prazos: Cadastrados, Vencidos, A vencer em até 30 dias, 31 a 60 e 61 a 90. Cada documento entra numa faixa só; clique num cartão para filtrar.',
            'Assinatura e revisão: "Sem link assinado" e "Revisões pendentes" (marcadas à mão ou com a data de revisão vencida). É outro controle: um documento pode estar no prazo e sem a versão assinada.',
            'Filtros por empresa, unidade, tipo, responsável e situação. A lista vem ordenada pelo próximo prazo (vencimento ou revisão, o que vier antes).',
            '"Abrir assinado" abre o arquivo; sem link, "+ Inserir link" abre o cadastro.',
            'Menu ⋯: Editar, Renovar / Nova revisão, Desativar (não será renovado), Histórico de revisões e Remover (pede confirmação; não apaga o arquivo no SharePoint/Drive).',
          ],
        },
        {
          titulo: 'Renovar e alertas automáticos',
          passos: [
            '"Renovar / Nova revisão" abre o cadastro copiado: preencha as novas datas, a versão e o link. A versão anterior vai para o histórico com o link preservado.',
            'Todo dia útil, às 08h10 de Porto Velho, o portal envia e-mail quando um prazo chega a um dos marcos marcados no documento e quando vence: um aviso por marco.',
            'O cliente recebe os da empresa dele. Na equipe, recebe o responsável pelo acompanhamento; sem responsável, gestores e administradores.',
            '"+ Novo tipo de documento" amplia a lista (ex.: Laudo de SPDA). Tipo desativado sai do cadastro, mas os documentos dele continuam.',
            'O cliente vê os documentos da empresa dele, abre o assinado e pode clicar em "Pedir renovação" (à vista na linha, ao lado do arquivo), que abre um chamado em Documentos já preenchido e ligado ao documento. Cliente de uma empresa só vê a unidade em destaque, sem o nome da empresa em cada linha.',
            'Chamado automático: faltando 60 dias ou menos para o próximo prazo (vencimento ou revisão) e sem chamado ligado ao documento, o portal abre sozinho um chamado de renovação para a empresa, em Documentos, prioridade Normal, já com o responsável pelo acompanhamento. Ele aparece na coluna Situação como "Chamado #N".',
            'Para um documento que a empresa trata por conta própria, desmarque "Abrir chamado de renovação automaticamente" no cadastro (o e-mail de alerta continua). A equipe também pode abrir o chamado antes pelo menu ⋯ "Abrir chamado de renovação".',
            'A empresa não vai renovar: use o menu ⋯ "Desativar (não será renovado)" e informe o motivo (obrigatório; o cliente também vê). O documento sai da lista e dos indicadores, para de gerar e-mails de alerta e não abre chamado automático. Ele fica na seção "Desativados · não serão renovados", no fim da tela, com data e motivo, e a equipe pode clicar em Reativar (volta a valer tudo). A desativação e a reativação ficam anotadas em Observações.',
            'Se já existir chamado de renovação aberto, a janela de desativação avisa: cancele o chamado pelo atendimento, se não for mais necessário. Prefira Desativar a Remover: Remover apaga o registro do portal.',
          ],
          dica: 'Marco que cair em fim de semana ou feriado sai no próximo dia útil.',
          link: { href: '/documentos', rotulo: 'Abrir Documentos SST' },
        },
      ],
    },

    {
      id: 'treinamentos',
      titulo: 'Treinamentos (EAD)',
      rotas: ['/treinamentos'],
      slides: [
        {
          titulo: 'Relatório de treinamentos',
          passos: [
            'Indicadores (Concluídos, Em andamento, Não iniciados) e gráficos por situação, empresa e cursos que mais travam.',
            '"Por colaborador": filtre por empresa, curso e situação. Atualizar do EAD busca o dado na hora; Baixar planilha gera a lista para o Excel. Para o cliente de uma empresa só, a coluna Empresa e o gráfico por empresa não aparecem.',
            'O aviso de e-mails com matrícula no EAD sem certificado cadastrado indica cadastros faltando em Certificados.',
            'Aviso ao cliente às segundas e sextas (7h30, exceto feriado cadastrado; se cair em feriado, não envia naquele dia): cada empresa com a ferramenta Treinamentos recebe por e-mail os treinamentos em aberto (certificado ainda não emitido e curso não concluído) de cada colaborador, com percentual e "sem avanço há N dias". Concluídos aparecem uma vez. Empresa sem pendência, sem a ferramenta ou interna não recebe. Cada envio fica registrado; no máximo um por empresa por dia. A prévia sem envio fica em /api/cron/treinamentos-andamento?previa=1 (equipe logada).',
          ],
          dica: 'A leitura automática do EAD roda todo dia às 05h de Porto Velho. Certificados de origem manual não são alterados por ela. Quando o curso no EAD não traz "NR" no nome (ex.: "Integração de Segurança e Saúde Ocupacional"), o portal casa pelo nome do curso; se mesmo assim aparecer "Não informado", confira o e-mail e o curso no EAD do certificado.',
        },
      ],
    },

    {
      id: 'conversas',
      titulo: 'Conversas',
      rotas: ['/equipe'],
      slides: [
        {
          titulo: 'Chat interno e com clientes',
          passos: [
            'Sala "Equipe toda": lida por toda a equipe interna.',
            'Equipe interna e Clientes: conversas privadas, só entre as duas pessoas. Mensagem privada nova acende um balão vermelho piscando na aba Conversas, em qualquer tela; some quando você abre a conversa.',
            'Quem mandou mensagem nova sobe para o topo da lista, em "Novas mensagens" (a mais recente primeiro), piscando e em negrito até você abrir a conversa. Nas demais seções, as conversas mais recentes ficam em cima.',
            'Abaixo de cada mensagem privada que você enviou: ✓ cinza = entregue; ✓✓ verde = a pessoa abriu a conversa e leu (passe o mouse para ver quando).',
            'O campo de escrever cresce com o texto. Enter envia; Shift+Enter quebra a linha.',
            'Reações: ☺+ abaixo da mensagem (👍 ❤️ 😂 😮 🙏 ✅), uma por pessoa; clicar de novo retira. Passe o mouse para ver quem reagiu.',
            '🎤 grava áudio de até 2 minutos (o navegador pede permissão do microfone na primeira vez): "Enviar áudio" manda, "Descartar" apaga. 📷 envia imagem (JPG, PNG ou WEBP até 10 MB); também dá para colar um print com Ctrl+V. O texto escrito no campo vai junto como legenda da imagem. 📎 envia arquivo: PDF, Word, Excel, PowerPoint, CSV ou TXT, até 10 MB (executáveis e compactados não são aceitos); o texto do campo vai junto como legenda. Na conversa, o arquivo aparece com nome e tamanho e os botões Abrir e Baixar; a imagem também tem Baixar (salva com o nome original). Só quem está na conversa abre e baixa os arquivos (na sala "Equipe toda", toda a equipe).',
            'As mensagens se atualizam sozinhas a cada poucos segundos e não geram e-mail.',
          ],
          atencao: 'Se o cliente pedir um serviço pelo chat, abra um chamado para ele. Conversa não tem prazo, não entra no histórico do chamado nem nos indicadores.',
        },
      ],
    },

    {
      id: 'administracao',
      titulo: 'Empresas e usuários',
      rotas: ['/administracao/*'],
      slides: [
        {
          titulo: 'Cadastrar uma empresa',
          tela: {
            url: '/administracao/empresas',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Razão social', valor: 'Empresa A Ltda', obrigatorio: true }, { rotulo: 'CNPJ', valor: '00.000.000/0001-00' }, { rotulo: 'Marca que atende', valor: 'Real Life SSMA', obrigatorio: true }, { rotulo: 'E-mail', valor: 'contato@empresa.com.br' }] },
              { t: 'botoes', itens: [{ rotulo: 'Cadastrar empresa', primario: true }] },
            ],
          },
          passos: [
            'Preencha razão social, nome fantasia, CNPJ, a marca que atende (ÁgilMed ou Real Life), situação e contatos. Clique em Cadastrar empresa e depois crie os usuários dela.',
            'Cobrar cliente após (dias): quantos dias corridos um chamado pode ficar em Aguardando cliente antes da cobrança automática (padrão 7, de 1 a 60).',
            'Ferramentas contratadas pelo cliente: são sete marcações — Treinamentos, Certificados, Documentos SST, EPI, Inspeções, Implantar o sistema e Auditar o sistema. Marque as do contrato. Empresa nova começa sem nenhuma. O teste de 7 dias avisa sozinho por e-mail: quando faltam 2 dias e no dia em que termina. Cada um sai uma vez só, para quem ligou o teste (ou, na falta dele, para os usuários cliente da empresa). Empresa interna não recebe nada. Quem ligou o teste sozinho aparece no botão "Testes de 7 dias", aqui em cima: a linha "Acabou, sem pedido" é a empresa que usou a ferramenta com os dados dela e parou — é a ligação mais fácil do mês. ATENÇÃO AO TESTE DE 7 DIAS: EPI e Inspeções o próprio cliente liga sozinho, em Contratar, uma vez por ferramenta. Durante o teste ele grava normalmente, mesmo sem a marcação aqui; passados os 7 dias a ferramenta fecha em modo leitura — ele continua vendo e imprimindo o que registrou e para de registrar, e o banco recusa a gravação, não é trava só de tela. Marcar a ferramenta aqui encerra o modo leitura e devolve tudo. O teste NÃO dispara os e-mails automáticos da ferramenta: esses continuam só para quem tem contrato. Sem a marcação, o cliente vê a ferramenta com cadeado, não acessa os dados dela nem recebe os e-mails automáticos dela, e pode clicar em "Quero uma proposta", que abre um chamado em Atendimento administrativo com o assunto "Contratação: <ferramenta>". O cliente também tem a aba Contratar, com as ferramentas, os cursos EAD e os outros serviços (lista em lib/servicos.ts) e o botão "Pedir orçamento", que abre chamado com o assunto "Orçamento: <serviço>" na categoria do serviço. A equipe continua vendo e controlando tudo.',
            'Cursos EAD na aba Contratar: o catálogo não mora no portal. É lido da plataforma (www.reallifessma.com.br/api/ead/catalogo), que por sua vez lê lib/cursos-ead.ts — o preço tem um dono só, e mudar o preço lá muda a tela do portal em até uma hora. Se a plataforma estiver fora do ar, o bloco vira o convite antigo, sem preços, e o pedido de orçamento continua funcionando. O chamado nasce na categoria Treinamentos com o curso, a carga e o preço de tabela já escritos na descrição; o cliente completa quantos alunos e quando começa.',
            'Laudos, programas e serviços na aba Contratar: a lista também não mora no portal. É lida do site (www.reallifessma.com.br/api/catalogo), que lê lib/documentos.ts e lib/servicos.ts — revisou um laudo no site, a tela do portal muda em até uma hora. O pedido vira chamado "Orçamento: <item>" com o link da página do site na descrição. Fila: itens de Saúde e Medicina Ocupacional caem em Saúde Ocupacional; os demais laudos e programas em Documentos; os serviços em Segurança do Trabalho. Quando a empresa já tem o documento em Documentos SST (casado pela sigla ou pelo nome do tipo), o item aparece primeiro com o selo "Sua empresa já tem" e o próximo prazo; com Documentos SST contratado, o botão leva à tela Documentos SST; sem contrato, abre chamado de orçamento de revisão/renovação. Se o site estiver fora do ar, a seção vira uma linha genérica de orçamento. A linha antiga "Laudos e programas" de lib/servicos.ts deixou de aparecer em Outros serviços (continua no arquivo).',
            'Tela inicial do cliente: os cartões saem de lib/modulos.ts, não de uma lista fixa. Ferramenta nova aparece sozinha, e as que a empresa não contratou ficam no bloco "Também fazemos isto", com cadeado e a frase do problema que a ferramenta resolve (o campo chamada). Para mudar esse texto de venda, mexa em lib/modulos.ts.',
          ],
          dica: 'A marca define as cores do portal e dos e-mails para o cliente. O e-mail da empresa recebe os avisos dos chamados abertos para toda a empresa. Empresa não é excluída: marque como Inativa. Contratação aprovada? Edite a empresa, marque a ferramenta e salve: libera na hora para todos os usuários dela.',
        },
        {
          titulo: 'Criar um usuário',
          tela: {
            url: '/administracao/usuarios',
            blocos: [
              { t: 'campos', n: 1, itens: [{ rotulo: 'Nome completo', valor: 'Maria Souza', obrigatorio: true }, { rotulo: 'E-mail', valor: 'maria@empresa.com.br', obrigatorio: true }, { rotulo: 'Senha inicial', valor: '••••••', obrigatorio: true }] },
              { t: 'campos', n: 2, itens: [{ rotulo: 'Perfil de acesso', valor: 'Cliente', obrigatorio: true }, { rotulo: 'Empresa', valor: 'Empresa A' }] },
              { t: 'botoes', itens: [{ rotulo: 'Criar usuário', primario: true }] },
            ],
          },
          passos: [
            'Nome, e-mail, senha inicial (mínimo 6), telefone e cargo.',
            'Perfil: Cliente (exige empresa), Atendimento, Gestor ou Administrador. Ao criar, a pessoa recebe e-mail com o endereço e a senha.',
            'Cliente que cuida de vários CNPJs: marque em "Outras empresas que pode atender" (só gestor e admin). A empresa do campo Empresa é a principal. No portal, ele troca de empresa no topo da tela e escolhe a empresa ao abrir o chamado. Ele vê uma empresa por vez, mas recebe os e-mails de todas.',
            'E-mail já cadastrado? A tela avisa e oferece "Acrescentar ao acesso de…": a empresa entra na lista da pessoa e a senha dela não muda. Não crie um segundo e-mail para a mesma pessoa.',
            'Equipe interna: "Pode atender chamados fora do horário" libera a pessoa da trava de horário (seg a sex, 8h às 17h). Só administrador marca; na lista aparece "fora do horário".',
          ],
          atencao:
            'Só administrador cria ou edita administradores. Ninguém altera o próprio perfil ou situação, e o último administrador ativo não pode ser rebaixado. Para desligar alguém, edite e marque Inativo. Esqueceu a senha? Edite o usuário e defina uma nova senha.',
        },
      ],
    },

    {
      id: 'rotinas',
      titulo: 'Rotinas automáticas e e-mails',
      rotas: [],
      slides: [
        {
          titulo: 'O que o sistema faz sozinho',
          tela: {
            url: '/painel',
            blocos: [
              {
                t: 'tabela',
                colunas: ['Rotina', 'Quando (Porto Velho)', 'O que faz'],
                linhas: [
                  ['Alerta de SLA', 'Dias úteis, 08h', 'E-mail com chamados atrasados'],
                  ['Cobrança do cliente', 'Dias úteis, 08h20', 'E-mail ao cliente com chamado parado'],
                  ['Boletim', 'Segunda, 07h', 'Certificados a vencer'],
                  ['Leitura do EAD', 'Todo dia, 05h', 'Atualiza o progresso'],
                  ['Andamento dos treinamentos', 'Segunda e sexta, 07h30', 'E-mail ao cliente com treinamentos em aberto'],
                  ['Encerramento', 'De hora em hora', 'Resolvido há 24h úteis → Encerrado'],
                ],
              },
            ],
          },
          passos: [
            'Alerta de SLA: a equipe recebe a lista de chamados com prazo vencido (sem contar os Aguardando cliente), e cada responsável recebe os seus.',
            'Cobrança do cliente: chamado em Aguardando cliente além do prazo da empresa gera e-mail ao solicitante, a quem abriu (se cliente) e aos participantes do cliente; repete a cada 3 dias úteis até ele responder. Empresa interna fica fora. A cobrança fica registrada no histórico do chamado.',
            'O e-mail de cobrança diz de quem a resposta é esperada (o solicitante; sem ele, quem abriu; se a equipe abriu, os usuários do cliente no chamado), quem abriu, a empresa e a última mensagem escrita pela equipe ("O que precisamos"). Por isso, ao pôr em Aguardando cliente, escreva na conversa exatamente o que falta.',
            'Mensagens automáticas na conversa do chamado: ao abrir, entrar em atendimento, reabrir, aguardar cliente, suspender, retomar, resolver e encerrar.',
          ],
        },
        {
          titulo: 'Quem recebe cada e-mail',
          passos: [
            'Chamado aberto: a equipe recebe "Novo chamado"; o cliente recebe a confirmação com prazo e posição na fila.',
            'Resposta da equipe, mudança de situação, de prioridade ou de responsável: o lado do cliente é avisado (em chamado restrito, só quem abriu e os participantes).',
            'Mensagem do cliente: o responsável (ou a equipe, se não houver responsável).',
            'Resolvido: convite de avaliação ao solicitante (ou a quem abriu, se for do cliente), uma vez por chamado. Avaliação Ruim: e-mail reservado a gestores e admins.',
            'Citação @Nome: a pessoa citada, se tiver acesso ao chamado.',
          ],
        },
      ],
    },

    {
      id: 'boas-praticas',
      titulo: 'Boas práticas',
      slides: [
        {
          titulo: 'Combinados do time',
          passos: [
            'Comece o dia pela Minha fila em Prioridades e atenda de cima para baixo.',
            'Assuma (transfira para si) o chamado antes de começar: chamado sem responsável não conta para ninguém.',
            'Responda o cliente rápido, mesmo que seja só para confirmar o recebimento: a 1ª resposta é medida.',
            'Divida trabalhos longos em etapas: o cliente acompanha o % e cobra menos.',
            'Aguardando cliente só com pedido claro na conversa. Resolvido só com a solução entregue.',
            'Pedido de prazo maior? Fale com a gestão: extensão sem autorização não vale para as estrelas.',
          ],
        },
        {
          titulo: 'Sobre este manual',
          passos: [
            'O manual é atualizado junto com o portal. As telas são ilustrações com dados fictícios.',
            'É só para visualização: não pode ser baixado nem impresso, e mostra o e-mail de quem está vendo.',
            'Encontrou algo diferente no sistema? Avise a gestão para corrigir o manual.',
          ],
        },
      ],
    },

    {
      id: 'inspecoes',
      titulo: 'Inspeções · o ciclo inteiro',
      rotas: ['/inspecoes', '/inspecoes/*'],
      slides: [
        {
          titulo: 'Por onde começa, e onde termina',
          texto:
            'O módulo tem três entradas e sempre as mesmas três, na ordem em que o trabalho acontece: Inspeções (eu vejo), Não conformidades (eu investigo) e Planos de ação (eu trato). Painel e Relatórios ficam no grupo de acompanhar; Modelos e Locais, no de preparar. "Apontamento de campo" não é entrada de menu: é o que se faz dentro de uma inspeção.',
          tela: {
            url: '/inspecoes',
            blocos: [
              menu('Inspeções'),
              { t: 'topo', sobre: 'Inspeções', titulo: 'Inspeções' },
              {
                t: 'campos',
                n: 1,
                itens: [
                  { rotulo: '1. Escolha o checklist', valor: 'Segurança do trabalho — geral' },
                  { rotulo: '2. Local (opcional)', valor: 'Galpão 03' },
                ],
              },
              { t: 'botoes', itens: [{ rotulo: '3. Começar a inspeção', primario: true }] },
              {
                t: 'cartoes',
                n: 2,
                itens: [
                  { titulo: '1. Em campo', texto: 'Estou apontando. Pode fechar o celular e voltar.' },
                  { titulo: '2. Concluída', texto: 'Checklist respondido. Ainda dá para rever.' },
                  { titulo: '3. Relatório emitido', texto: 'Tem código, data e hora. Mudança vira revisão.' },
                ],
              },
              {
                t: 'tabela',
                n: 3,
                colunas: ['Checklist', 'Local', 'Quando', 'Situação'],
                linhas: [
                  ['Segurança — geral', 'Galpão 03', '21/11 14:20', 'Em campo'],
                  ['Combate a incêndio', 'Oficina', '14/11 16:20', 'Relatório emitido'],
                ],
                pilulas: 3,
              },
            ],
          },
          passos: [
            'O quadro de começar fica acima da lista e tem três passos numerados. Pode somar quantos checklists quiser: viram uma visita só, com um documento e um código só.',
            'Os três cartões dizem o caminho inteiro. Eles aparecem mesmo com a lista vazia — quem ainda não fez a primeira inspeção é justamente quem precisa deles.',
            'A coluna Situação vai até o fim: "Concluída · falta emitir" é inspeção que acabou e cujo relatório nunca saiu. Esse caso era invisível antes.',
          ],
          dica: 'Começar abre a tela de campo já com a visita criada. Ninguém aponta sem visita aberta — era por ali que se entrava numa tela sem começo nem fim.',
          link: { href: '/inspecoes', rotulo: 'Abrir Inspeções' },
        },

        {
          titulo: 'Campo: apontar, e a conferência de saída',
          texto:
            'A tela de campo é de celular, de pé, no cliente. Aponta-se com foto, voz e GPS, dentro ou fora do checklist. Sem sinal, o apontamento fica guardado no aparelho (IndexedDB) e sobe sozinho quando a rede volta. A caixa da foto tem duas metades: Câmera abre a câmera na hora (o caminho de quem está em campo) e Arquivo abre a galeria do celular ou os arquivos do computador — serve para a foto que já existe, mandada pelo encarregado ou tirada antes de abrir o portal.',
          tela: {
            url: '/inspecoes/campo',
            blocos: [
              { t: 'topo', sobre: 'Inspeções', titulo: 'Apontamento de campo', botoes: ['Encerrar e emitir'] },
              {
                t: 'checklist',
                n: 1,
                itens: [
                  { texto: 'Tudo enviado', feito: true },
                  { texto: '2 itens de checklist sem resposta' },
                  { texto: 'Ciência do cliente em branco' },
                ],
              },
              { t: 'aviso', texto: 'Encerrar reserva o código do relatório. Depois disso, mudança vira revisão nova.', tom: 'alerta' },
            ],
          },
          passos: [
            'A conferência de saída aparece ANTES do clique: o que está preso no aparelho, o que ficou sem resposta e se falta a ciência de quem recebeu a visita.',
            'O sinal não é só cor — o × e o ✓ dizem a mesma coisa para quem não distingue vermelho de verde.',
            'Encerrar conclui os checklists, e é o gatilho do banco que abre uma não conformidade para cada item reprovado, já com a visita, a foto e o local.',
          ],
          atencao:
            'A visita não encerra com apontamento pendente no aparelho. Emitir um relatório COM CÓDIGO que afirma menos do que foi visto é pior do que não ter relatório: tem número de série e ar de completo.',
        },

        {
          titulo: 'Corrigir uma inspeção já encerrada',
          texto:
            'Gestor e admin corrigem o RIC inteiro, pelo botão "Corrigir esta inspeção" na própria tela do relatório. O cabeçalho — local, quem inspecionou, início, encerramento, coordenada e observações — se corrige ali mesmo; os apontamentos se corrigem em "Corrigir os apontamentos", que reabre a visita e leva de volta à tela de campo. Toda correção exige motivo.',
          tela: {
            url: '/inspecoes/visita/<id>',
            blocos: [
              {
                t: 'topo',
                sobre: 'RIC-2026-0001',
                titulo: 'Relatório de inspeção de campo',
                botoes: ['Corrigir esta inspeção'],
              },
              {
                t: 'aviso',
                texto: 'O código não muda. Ao salvar, o mesmo relatório passa da revisão 02 para a 03.',
                tom: 'alerta',
              },
            ],
          },
          passos: [
            'O motivo é obrigatório e sai impresso no "Histórico de correções", no fim do documento, junto com o que mudou, quem mudou e em que revisão.',
            'Para corrigir só a redação de um apontamento, use "Editar texto", logo abaixo da descrição dele no relatório. Muda título e descrição na hora, sem reabrir a visita, com motivo obrigatório, linha "Apontamento corrigido" no histórico e revisão subindo. Classificação, gravidade, prazo e fotos continuam em "Corrigir os apontamentos".',
            'Reencerrar uma visita corrigida NÃO emite código novo: revisa o relatório que já existe. O cliente nunca fica com duas folhas sobre o mesmo dia.',
            'A data de encerramento e a coordenada continuam sendo as da visita, mesmo que a correção aconteça semanas depois — quem precisa mudar a hora faz isso no cabeçalho, de propósito.',
          ],
          atencao:
            'A empresa não entra na correção. O código RIC é por empresa e por ano: mover a visita de cliente deixaria um buraco na sequência de um e um número fora de ordem no outro. Visita lançada no cliente errado se cancela e se refaz.',
        },

        {
          titulo: 'A não conformidade, em quatro abas',
          texto:
            'A ficha é o item 10.2 desenhado: Ocorrência, Investigação, Plano de ação e Verificação. A bolinha na aba diz qual ainda está em branco. Salvar e Encerrar ficam fora das abas, sempre à vista.',
          tela: {
            url: '/inspecoes/nc',
            blocos: [
              menu('Inspeções'),
              { t: 'topo', sobre: 'Inspeções', titulo: 'Não conformidades' },
              {
                t: 'tabela',
                n: 1,
                colunas: ['Número', 'O que foi encontrado', 'Prazo', 'Situação'],
                linhas: [
                  ['NC-2026-0003', 'Trabalho em altura sem talabarte', '28/11', 'Aberta'],
                  ['NC-2026-0002', 'Corredor obstruído no Galpão 03', '24/11', 'Em ação'],
                ],
                pilulas: 3,
              },
              {
                t: 'opcoes',
                n: 2,
                itens: [
                  { rotulo: 'Ocorrência', desc: 'o que foi visto, e o que se fez na hora' },
                  { rotulo: 'Investigação', desc: 'os cinco porquês e a causa-raiz', ativo: true },
                  { rotulo: 'Plano de ação', desc: 'as ações, com dono e prazo' },
                  { rotulo: 'Verificação', desc: 'se funcionou mesmo' },
                ],
              },
            ],
          },
          passos: [
            'Toda NC tem número: NC-AAAA-NNNN por empresa e ano (CA, em auditoria). A sequência usa trava de transação — duas pessoas apontando ao mesmo tempo não recebem o mesmo número.',
            'O botão Ficha abre a RNC em oito seções, para imprimir ou salvar em PDF. Cabeçalho e rodapé em toda folha, "pág. 2 de 9", fotos do campo e assinaturas no fim.',
            'Encerrar exige causa e ação corretiva preenchidas. É o que a ISO 45001 e a 9001 pedem no 10.2 — fechar sem isso é só arquivar o problema.',
          ],
          dica: 'A ficha diz de qual visita o desvio saiu, com link. Em sistema concorrente esse campo existe e vive vazio, porque lá a NC é digitada de novo, à mão.',
          link: { href: '/inspecoes/nc', rotulo: 'Abrir Não conformidades' },
        },

        {
          titulo: 'Cancelar ou excluir uma inspeção',
          texto:
            'Só a equipe interna vê o botão Excluir na lista de Inspeções. Ele age sobre a linha inteira, ou seja, a visita com todos os checklists dela, e pede motivo obrigatório.',
          passos: [
            'Na linha da inspeção, clique em Excluir e escreva o motivo.',
            'Cancelar (fica no histórico): para visita real aberta por engano. A visita e os checklists viram Cancelada, e as não conformidades geradas por ela são canceladas junto (as encerradas ficam como estão).',
            'Excluir definitivamente: só para teste ou duplicada. A visita, os checklists, as respostas e as não conformidades geradas saem do portal. Antes, o banco guarda uma cópia em inspecao_exclusoes (e cada NC em nc_exclusoes), com quem, quando e por quê.',
          ],
          atencao:
            'Inspeção com relatório emitido (código RIC) não pode ser excluída, só cancelada: o cliente já recebeu o documento com aquele código. As fotos ficam no armazenamento. Não há desfazer pela tela.',
          link: { href: '/inspecoes', rotulo: 'Abrir Inspeções' },
        },

        {
          titulo: 'Cancelar ou excluir uma não conformidade',
          texto:
            'Só a equipe interna (atendimento, gestor e admin) vê o botão Excluir na lista de Não conformidades, de inspeção e de auditoria. Ele abre duas saídas, as duas com motivo obrigatório.',
          passos: [
            'Na linha da NC, clique em Excluir e escreva o motivo.',
            'Cancelar (fica no histórico): para NC real lançada por engano ou que deixou de fazer sentido. Ela vira Cancelada, mostra o motivo na coluna Situação, sai de "Só as que faltam tratar" e dos indicadores. As ações abertas dela são canceladas junto e param de cobrar prazo em Planos de ação. NC Encerrada não se cancela.',
            'Excluir definitivamente: só para teste ou duplicada. A NC e as ações dela saem do portal. Antes, o banco guarda em nc_exclusoes uma cópia completa, com quem excluiu, quando e por quê.',
            'Nos dois casos, se a NC veio de um item reprovado, a inspeção não volta a criá-la quando for salva de novo.',
          ],
          atencao:
            'O número da NC excluída não é reaproveitado: a próxima NC continua a sequência, e o buraco é explicado pelo registro de exclusão. Não há desfazer pela tela; para recuperar, a cópia está em nc_exclusoes, no Supabase. O cliente não cancela nem exclui.',
          link: { href: '/inspecoes/nc', rotulo: 'Abrir Não conformidades' },
        },

        {
          titulo: 'Planos de ação e os relatórios',
          texto:
            'Uma não conformidade pode ter várias ações, de tipos diferentes. A ação nasce dentro da NC, junto da causa que a justifica; esta tela é para acompanhar o que está parado onde.',
          tela: {
            url: '/inspecoes/planos',
            blocos: [
              menu('Inspeções'),
              { t: 'topo', sobre: 'Inspeções', titulo: 'Planos de ação' },
              {
                t: 'kanban',
                n: 1,
                colunas: [
                  { titulo: 'A fazer', cartoes: [{ texto: 'Correção · linha de vida provisória', tom: 'ruim' }] },
                  { titulo: 'Em execução', cartoes: [{ texto: 'Corretiva · revisar a permissão de trabalho' }] },
                  { titulo: 'Em verificação', cartoes: [{ texto: 'Verificação · conferir uso do bloqueio', tom: 'alerta' }] },
                  { titulo: 'Encerrada', cartoes: [{ texto: 'Demarcação refeita · eficácia confirmada', tom: 'bom' }] },
                ],
              },
            ],
          },
          passos: [
            'Os quatro tipos são os que o auditor procura: correção resolve o que está na frente; corretiva ataca a causa; preventiva estende a lição; verificação confere depois.',
            'A ação só sai da fila respondendo "funcionou" ou "não resolveu". É isso que alimenta o índice de eficácia — sem essa pergunta, o ciclo não fecha.',
            'Lançou errado? Na aba Plano de ação da NC, o botão Editar corrige o texto, o tipo, o responsável e o prazo sem apagar a ação. Toda troca de prazo fica anotada na ação ("Prazo alterado de … para … em …") e aparece como "prazo alterado" embaixo da data. Ação encerrada ou cancelada não se edita.',
            'Relatórios tem duas abas: Emitidos (o arquivo, por código, onde a sequência mostra se faltou mês) e Do período (o consolidado da reunião mensal).',
          ],
          atencao:
            'Antes de usar, a migração supabase/planos-de-acao.sql precisa ter rodado. Sem ela as telas avisam o que falta em vez de dar erro de banco.',
          link: { href: '/inspecoes/planos', rotulo: 'Abrir Planos de ação' },
        },
      ],
    },
  ],
}

export default manualInterno
