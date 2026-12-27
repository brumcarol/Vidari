# Boneca em 3D dos exercícios (em aprovação)
- Corpo, rosto, cabelo e tênis vêm do MakeHuman (peças de uso livre, CC0). `build.py` monta o corpo e o esqueleto e marca a região de cada músculo; `paint.py` pinta a pele e a roupa.
- `doll.js` transforma as poses de `src/domain/movement/library.ts` em poses 3D; `gear.js` monta os aparelhos; `player.js` desenha todas as animações da tela com um motor só (three.js).
- `model.json` e os `.webp` são o resultado pronto, usado pela prévia. Ainda não está no app.
