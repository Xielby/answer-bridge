async function renderAnswerWidget(source, el, ctx) {
  const child = new MarkdownRenderChild(el);
  ctx.addChild(child);
  let released = false;
  let dispose;
  child.register(() => { released = true; if (dispose) dispose(); });
  try {
    const data = await AnswerCodec.decode(source.trim());
    if (!released) dispose = AnswerWidget.mount(el, data, {plugin: true});
  } catch (err) {
    el.textContent = '无法读取这张图，请重新完整复制回答。' + String(err?.message || '');
  }
}
