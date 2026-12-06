export function limitTasks(maximum) {
  let active = 0;
  const pending = [];
  function drain() {
    while (active < maximum && pending.length) {
      const { task, resolve, reject } = pending.shift();
      active++;
      Promise.resolve().then(task).then(resolve, reject).finally(() => { active--; drain(); });
    }
  }
  return (task) => new Promise((resolve, reject) => {
    pending.push({ task, resolve, reject }); drain();
  });
}
