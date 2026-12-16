// /api/meta-oauth e o UNICO endereco de retorno registrado no app para OAuth,
// entao o fluxo real de conexao (login Meta -> selecao da Pagina -> salvar)
// vive em /api/instagram/connect e e servido aqui tambem.
//
// O conteudo anterior deste arquivo ("cole o token no textarea") era ferramenta
// de desenvolvimento e foi removido: um revisor da Meta recusaria a tela.
export { GET } from "@/app/api/instagram/connect/route"
