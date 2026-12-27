# Boneca em 3D dos exercícios (em aprovação)

**Descartada em 28/12.** A que está no app é a desenhada: `src/domain/movement/figure.js`. O resto daqui é só histórico.
- Corpo e tênis vêm do MakeHuman (peças de uso livre, CC0). `build.py` monta o corpo e o esqueleto e marca a região de cada músculo; `paint.py` pinta a pele e a roupa.
- `doll.js` transforma as poses de `src/domain/movement/library.ts` em poses 3D; `gear.js` monta os aparelhos; `player.js` desenha todas as animações da tela com um motor só (three.js).
- `model.json` e os `.webp` são o resultado pronto, usado pela prévia. Ainda não está no app.

- A cabeça são duas imagens (`h_front.webp`, `h_back.webp`): o rosto da foto que a usuária mandou e o cabelo ondulado desenhado em mechas (`cabeca/`). Ela gira com o pescoço e o cabelo cai pelo peso.
