// proof-clock: dough rises in an arch towards the "doubled" line while the
// countdown runs; the kitchen temperature slider sets how fast.
(() => {
  WIDGET_FONTS.add('Alegreya+Sans:ital,wght@0,400;0,500;0,700;0,800;1,400');

  const stages = ['Mix', 'Bulk', 'Shape', 'Proof', 'Bake'];
  const now = 3; // index of the running stage

  LOOKS['proof-clock'] = () => `<div class="wg wg-proof-clock" data-look="proof-clock">
  <div class="plate">
    <div class="top">
      <div class="oven" aria-hidden="true">
        <span class="back"></span>
        <span class="win"><i class="line"></i><i class="dough"></i></span>
      </div>
      <div class="time">
        <h4>Country loaf</h4>
        <b>1:24</b>
        <p>left in the final proof</p>
        <p class="at">Bake at 11:40</p>
      </div>
    </div>
    <ol class="stages">
      ${stages
        .map(
          (s, i) =>
            `<li class="${i < now ? 'done' : i === now ? 'on' : ''}"${i === now ? ' aria-current="step"' : ''}>${s}</li>`,
        )
        .join('')}
    </ol>
    <label class="temp">
      <span class="tl">Kitchen</span>
      <input type="range" min="18" max="30" value="24" aria-label="Kitchen temperature" />
      <span class="tv">24 °C</span>
    </label>
    <p class="hint">A warmer kitchen proofs faster.</p>
  </div>
</div>`;
})();
