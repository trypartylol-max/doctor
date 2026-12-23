// Doctor · definiciones: regiones, preguntas, pruebas con cámara y pruebas sin cámara.
// Todo en español. Nada aquí diagnostica: ordena la información para la consulta.
window.DOC = window.DOC || {};

DOC.REGIONS = {
  hombro: {
    name: 'Hombro',
    zonas: ['Punta del hombro (arriba)', 'Frente del hombro', 'Costado del brazo, bajo el hombro', 'Detrás del hombro', 'Sube hacia el cuello', 'Baja por el brazo hasta el codo o más'],
    sintomas: ['Duele al levantar el brazo de lado', 'Duele solo en un tramo al subir o bajar el brazo', 'Duele al dormir sobre ese lado', 'Duele al llevar la mano a la espalda o ponerme una chaqueta', 'Debilidad al levantar o sostener cosas', 'Chasquido o crujido', 'Sensación de que se sale o se suelta', 'Hormigueo o adormecimiento'],
    alarma: ['Desde la caída casi no puedo levantar el brazo', 'Deformidad o bulto que antes no estaba', 'Hormigueo o debilidad que va a más', 'Fiebre, o el hombro está caliente y rojo', 'Dolor en el pecho o falta de aire junto con el dolor'],
    tests: ['hombro_abd', 'hombro_flex']
  },
  rodilla: {
    name: 'Rodilla', fem: true,
    zonas: ['Cara interna', 'Cara externa', 'Frente o rótula', 'Detrás de la rodilla', 'Toda la rodilla'],
    sintomas: ['Se traba y no estira del todo', 'Falla o se va', 'Se hincha', 'Chasquido o crujido', 'Duele al agacharme o en cuclillas', 'Duele al girar con el pie apoyado', 'Duele al subir o bajar escaleras', 'Rígida por la mañana'],
    alarma: ['No puedo apoyar el peso', 'Bloqueada: no puedo estirarla', 'Se hinchó mucho y rápido', 'Fiebre, o la rodilla está caliente y roja', 'Pantorrilla hinchada, caliente o dolorosa'],
    tests: ['rodilla_flex', 'rodilla_squat']
  },
  otra: {
    name: 'Otra zona',
    zonas: [],
    sintomas: ['Se hincha', 'Chasquido o crujido', 'Debilidad', 'Hormigueo o adormecimiento', 'Rigidez', 'Duele de noche'],
    alarma: ['No puedo usar esa parte del cuerpo', 'Deformidad visible', 'Hormigueo o debilidad que va a más', 'Fiebre, o la zona está caliente y roja'],
    tests: []
  }
};

DOC.SIDES = { D: 'derecho', I: 'izquierdo' };
DOC.SIDES_F = { D: 'derecha', I: 'izquierda' };
// Nombre de la zona con el lado concordado: «Hombro derecho», «Rodilla derecha».
DOC.zoneName = (region, side) => { const R = DOC.REGIONS[region]; return R.name + (side ? ' ' + (R.fem ? DOC.SIDES_F : DOC.SIDES)[side] : ''); };

DOC.INICIO = ['Caída o golpe', 'Torsión o mal giro', 'Esfuerzo o al levantar algo', 'En el gym o haciendo deporte', 'Poco a poco, sin causa clara', 'Otro'];
DOC.HECHO = ['Reposo', 'Hielo o calor', 'Antiinflamatorios', 'Fisioterapia', 'Ejercicios por mi cuenta', 'Infiltración', 'Radiografía', 'Ecografía', 'Resonancia', 'Nada todavía'];
DOC.CIRUGIA = ['No', 'Me la mencionaron', 'Me la recomendaron', 'Ya tengo fecha'];

// Puntos de MediaPipe Pose (I = izquierdo y D = derecho de la persona):
// 11/12 hombros, 13/14 codos, 23/24 caderas, 25/26 rodillas, 27/28 tobillos.
// "angle": ángulo en el punto del medio. "flex": 180 menos ese ángulo (0 = recto).
DOC.TESTS = {
  hombro_abd: {
    name: 'Levantar el brazo de lado', short: 'Abducción', region: 'hombro',
    view: 'De frente a la cámara, de la cadera para arriba como mínimo.',
    how: ['Apoya el teléfono a la altura del pecho, a 2–3 metros.', 'Brazo estirado y la palma mirando hacia adelante.', 'Sube el brazo de lado, despacio, hasta donde puedas.', 'Si duele en algún punto, quédate quieto 2 segundos ahí: suena un pitido y queda marcado.', 'Arriba del todo, quédate quieto 2 segundos y baja despacio.'],
    pts: { I: [23, 11, 13], D: [24, 12, 14] }, metric: 'angle', ref: 180, min: 25
  },
  hombro_flex: {
    name: 'Levantar el brazo hacia adelante', short: 'Flexión', region: 'hombro',
    view: 'De lado, con el brazo que mides más cerca de la cámara.',
    how: ['Ponte de perfil a 2–3 metros del teléfono.', 'Brazo estirado y el pulgar hacia arriba.', 'Sube el brazo por delante, despacio, hasta donde puedas.', 'Si duele en algún punto, quédate quieto 2 segundos ahí.', 'Arriba del todo, quédate quieto 2 segundos y baja despacio.'],
    pts: { I: [23, 11, 13], D: [24, 12, 14] }, metric: 'angle', ref: 180, min: 25
  },
  rodilla_flex: {
    name: 'Doblar la rodilla (talón atrás)', short: 'Flexión', region: 'rodilla',
    view: 'De lado y de cuerpo entero, con la pierna que mides más cerca de la cámara.',
    how: ['Apóyate en una pared o en una silla para no perder el equilibrio.', 'De pie y de perfil, lleva el talón hacia el glúteo, despacio.', 'Si duele en algún punto, quédate quieto 2 segundos ahí.', 'En tu máximo, quédate quieto 2 segundos y baja despacio.'],
    pts: { I: [23, 25, 27], D: [24, 26, 28] }, metric: 'flex', ref: 130, min: 15
  },
  rodilla_squat: {
    name: 'Sentadilla', short: 'Sentadilla', region: 'rodilla',
    view: 'De lado y de cuerpo entero.',
    how: ['Pies al ancho de los hombros y una silla detrás por seguridad.', 'Baja despacio solo hasta donde no duela mucho.', 'Si duele en algún punto, quédate quieto 2 segundos ahí.', 'Abajo del todo, quédate quieto 2 segundos y sube.'],
    pts: { I: [23, 25, 27], D: [24, 26, 28] }, metric: 'flex', ref: null, min: 15
  }
};

// Pruebas sin cámara: maniobras simples que la persona se hace sola. Solo se anota qué sintió;
// la app no interpreta los resultados (eso queda para Claude y el médico).
DOC.PRUEBAS = (() => {
const FUERZA = ['Sin dolor y con fuerza', 'Duele', 'Débil comparado con el otro lado', 'Duele y está débil'];
return {
  hombro: [
    { key: 'arco', name: 'Subir el brazo de lado', how: ['De pie, brazo estirado al costado.', 'Súbelo de lado despacio hasta arriba del todo y bájalo igual de despacio.', 'Fíjate en qué tramo aparece el dolor.'],
      opts: ['Sin dolor', 'Duele en un tramo del medio y arriba ya no', 'Duele arriba del todo', 'Duele en todo el recorrido', 'No puedo subirlo'] },
    { key: 'rotext', name: 'Empujar hacia afuera con el codo pegado', how: ['De pie junto al marco de una puerta.', 'Codo pegado al cuerpo y doblado en ángulo recto.', 'Apoya el dorso de la mano en el marco y empuja hacia afuera 5 segundos, sin mover el brazo.', 'Hazlo también con el otro brazo para comparar.'], opts: FUERZA },
    { key: 'rotint', name: 'Empujar hacia adentro con el codo pegado', how: ['Igual que la anterior, pero con la palma contra el marco.', 'Empuja hacia adentro 5 segundos, sin mover el brazo.', 'Compara con el otro brazo.'], opts: FUERZA },
    { key: 'lata', name: 'Brazo adelante y afuera, pulgar abajo', how: ['Brazo estirado a la altura del hombro, a medio camino entre adelante y el costado.', 'Gira la mano para que el pulgar mire hacia abajo, como vaciando una lata.', 'Sostén 10 segundos una botella de 1 litro, o pide a alguien que empuje suave hacia abajo.', 'Compara con el otro brazo.'], opts: FUERZA },
    { key: 'espalda', name: 'Mano a la espalda', how: ['Lleva la mano por detrás de la espalda y súbela por la columna, como para rascarte.', 'Mira hasta dónde llega el pulgar y compara con el otro lado.'],
      opts: ['Igual que el otro lado', 'Un poco menos que el otro', 'Solo hasta la cintura', 'Solo hasta el glúteo o el bolsillo', 'Duele mucho al intentarlo'] },
    { key: 'nuca', name: 'Mano a la nuca', how: ['Lleva la mano detrás de la cabeza con el codo abierto hacia el costado.'], opts: ['Sin dolor', 'Duele', 'No llego'] },
    { key: 'cruzar', name: 'Cruzar el brazo por delante', how: ['Lleva el brazo estirado por delante del pecho hacia el hombro contrario.', 'Con la otra mano, empuja suave el codo hacia ti.'], opts: ['Sin dolor', 'Duele arriba, en la punta del hombro', 'Duele en otra parte'] },
    { key: 'bajar', name: 'Bajar el brazo muy despacio', how: ['Sube el brazo de lado hasta arriba, o hasta donde puedas.', 'Bájalo muy despacio, contando hasta 5.'], opts: ['Baja controlado', 'Duele al bajar', 'Se me cae de golpe en un tramo'] }
  ],
  rodilla: [
    { key: 'cuclillas', name: 'Agacharte en cuclillas', how: ['Apóyate con las manos en una mesa.', 'Baja despacio en cuclillas lo que puedas, sin forzar.'], opts: ['Sin dolor', 'Duele por dentro', 'Duele por fuera', 'Duele adelante, en la rótula', 'No puedo bajar'] },
    { key: 'giro', name: 'Girar con el pie apoyado', how: ['De pie sobre la pierna lesionada, con la rodilla un poco doblada.', 'Apóyate con las manos en una mesa.', 'Gira el cuerpo despacio a un lado y al otro, 3 veces. Si duele fuerte, para.'], opts: ['Sin dolor', 'Duele por dentro', 'Duele por fuera', 'Se traba o engancha', 'Siento que falla'] },
    { key: 'escalon', name: 'Bajar un escalón', how: ['Baja un escalón despacio, primero con la pierna sana y luego con la lesionada.'], opts: ['Igual que con la otra', 'Duele', 'Me siento inseguro o falla'] },
    { key: 'rodillas', name: 'Arrodillarte', how: ['Sobre algo blando, apoya las dos rodillas en el suelo.'], opts: ['Sin dolor', 'Duele adelante', 'Duele en otra parte', 'No puedo'] },
    { key: 'estirar', name: 'Estirar del todo', how: ['Sentado en el suelo con las piernas estiradas.', 'Aprieta la parte de atrás de la rodilla contra el suelo.', 'Compara cuánto se estira con la otra.'], opts: ['Igual que la otra', 'Le falta un poco', 'Le falta bastante', 'Duele al estirar'] },
    { key: 'hinchazon', name: 'Hinchazón después de moverte', how: ['Al final del día o después de entrenar, mira y compara las dos rodillas.'], opts: ['No se hincha', 'Un poco', 'Bastante'] }
  ]
};
})();

// «2026-08» → «ago 2026».
DOC.fmtMonth = ym => { const m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][+m[2] - 1] + ' ' + m[1] : (ym || ''); };

DOC.DISCLAIMER = 'Doctor no diagnostica. Te ayuda a ordenar tu caso, medirte y llegar mejor preparado al médico.';
