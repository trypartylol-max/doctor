// Doctor · definiciones de la v1: regiones, preguntas y pruebas con cámara.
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

// «2026-08» → «ago 2026».
DOC.fmtMonth = ym => { const m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][+m[2] - 1] + ' ' + m[1] : (ym || ''); };

DOC.DISCLAIMER = 'Doctor no diagnostica. Te ayuda a ordenar tu caso, medirte y llegar mejor preparado al médico.';
