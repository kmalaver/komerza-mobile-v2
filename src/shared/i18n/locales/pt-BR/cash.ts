import type es from "../es/cash";

export default {
  closed: {
    noCashTitle: "Sentimos muito",
    noCash: "Você não tem um caixa aberto. Fale com seu administrador.",
    openTitle: "Caixa fechado",
    openMessage: "Você ainda não abriu o caixa de hoje. Abra-o para começar a trabalhar.",
    open: "Abrir caixa",
    understood: "Entendi",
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
