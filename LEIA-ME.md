# Rota do Malote

Página para o celular (Android, Chrome) com só os departamentos da Prefeitura de São João da Boa Vista que entram no
malote, a melhor ordem das paradas de hoje e o caminho pelo Google Maps. Grátis, sem login, sem servidor: tudo o que você
marca fica no celular.

## Como usar
1. Abra o link no Chrome do celular e toque em **⋮ > Adicionar à tela inicial** (ou "Instalar app").
2. De manhã, toque em **Paradas de hoje** e desmarque onde não vai passar. A ordem se recalcula sozinha e amanhã volta tudo marcado.
3. **Começar a rota** abre o Google Maps com a rota inteira (Pátio → longes → estacionamento do centro → Pátio). Com mais de 9 paradas, vira "parte 1" e "parte 2".
4. Para ir só até a próxima: no cartão **Próxima**, toque em **Ir**. Ao entregar, toque em **Entreguei** (2 toques no total: Entreguei → Ir). Errou? **Desfazer o último risco**.
5. Toque no nome de um lugar (ou no pino) para abrir a **ficha**: ligar, ver a fachada no Street View, escrever uma observação, tirar foto, arrastar o pino se estiver no lugar errado.
6. **Centro (a pé)**: depois do último longe, a Próxima vira **Estacionar** (Ir de carro até o estacionamento → **Estacionei**); daí em diante o "Ir" de cada departamento do centro é a pé. **Mudar onde estaciono** e toque no mapa.
7. Mexeu em pino, observação ou estacionamento? Na ficha, **Exportar meus ajustes** e me mande o arquivo para eu fixar no `lugares.json` (se o navegador limpar os dados, o que está só no celular se perde).

Sem sinal: a lista, as fichas, o checklist e o "Ir" funcionam (o Google Maps cuida do resto). Só o mapa de fundo precisa de internet.

## De onde vêm os dados
- Endereços e telefones: site da prefeitura (páginas de departamentos e de unidades de saúde) e o que você contou (Pátio, CEMIL, PGM, RH, Turismo).
- Coordenadas: conferidas uma a uma no Google Maps em 03/12/2026 (`ferramentas/aplicar_conferencia.py` tem a nota de cada uma). Pontos a confirmar no primeiro dia:
  - **Engenharia** (R. Carlos Kielander, 366) e **Habitação** (R. Antonina Junqueira, 195) caem no mesmo ponto (esquina?).
  - **Saúde**: o Google tem "Departamento de saúde" a ~50 m do nº 1520, na mesma avenida.
  - **Estacionamento**: por enquanto no ponto da Administração (R. Mal. Deodoro, 313), até você escolher a esquina.
- Ordem: tempos de carro do OSRM (dados do OpenStreetMap, respeitam mão única) gravados em `lugares.json`; o celular escolhe a melhor ordem (cálculo exato). O tempo mostrado é o do OSRM × 1,65, calibrado com o Google (49 min para a rota padrão).
- Turismo: a pé se a caminhada do estacionamento for de até ~600 m; senão, de carro.

## Para mexer (Claude)
- Lugares: `ferramentas/geocodificar.py` (só para refazer do zero) e `ferramentas/aplicar_conferencia.py`; matriz: `ferramentas/matriz.py` (rodar de novo se mudar lugar ou estacionamento); ícones: `ferramentas/icones.py`.
- **Antes de publicar: `python -X utf8 RotaMalote/ferramentas/carimbar.py`** (grava no sw.js a impressão dos arquivos; sem isso o celular continua na versão guardada). `teste_versao.py` falha se esquecer.
- Ajuste do celular (pino/estacionamento) guarda sobre qual ponto do json foi feito; quando o json muda (ajuste fixado ou ponto corrigido), o ajuste velho sai sozinho.
- Testes: `node --test RotaMalote/testes/` e `python -X utf8 RotaMalote/testes/teste_<nome>.py` (lugares, versao, tela, checklist, ficha, centro, ajustes, offline). Os de tela abrem um Chrome invisível em 412×915.
- Link do Google: até 9 paradas no meio (3 em navegador de celular); o limite está em `linkRota(..., maxParadas)`.
