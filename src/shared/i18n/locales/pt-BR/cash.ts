import type es from "../es/cash";

export default {
  closed: {
    title: "Caixa fechado",
    message: "Abra o caixa para começar o dia.",
    open: "Abrir caixa",
    askAdmin: "Peça ao escritório para abrir o caixa. Você entra assim que ele estiver aberto.",
    lock: "Bloquear",
  },
  opening: {
    title: "Abrindo o caixa",
    message: "Baixando o caixa e os empréstimos…",
  },
  close: {
    title: "Fechar caixa",
    message: "Ao fechar, as movimentações de hoje saem do dispositivo.",
    confirm: "Fechar caixa",
    pendingChanges: "Há alterações não enviadas. Conecte-se e espere o envio antes de fechar o caixa.",
  },
  closing: {
    title: "Fechando o caixa",
    message: "Aguardando a confirmação do servidor…",
  },
} satisfies typeof es;
