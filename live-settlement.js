(function () {
  'use strict';
  window.attachLiveSettlement = function (rt, base, host, live, emit) {
    const st = rt.state;
    function reviewStatus() {
      const version = st.council.session.context_version;
      return st.council.roles.map((role) => ({ roleName: role.name, roleId: role.id,
        contextVersion: `v${version}`,
        verified: role.final_verdict?.contextVersion === version && role.final_verdict?.round === st.round,
        publiclyStated: (st.publishedMessages || []).some(m => m.roleId === role.id && m.mode === 'review' &&
          m.contextVersion === version && m.bubbles?.some(b => typeof b === 'string' && b.trim())),
        rec: role.final_verdict?.rec || '', basis: role.final_verdict?.basis || '',
        reservation: role.final_verdict?.reservation || '' }));
    }
    rt.assessDiscussion = async () => {
      if (!live()) return { ready: true, consensus: false };
      const result = await host('assess');
      const reviewed = reviewStatus();
      const complete = reviewed.every((item) => item.verified && item.publiclyStated);
      const contradictions = Array.isArray(result.contradictions) ? result.contradictions : [];
      const consensus = result.consensus === true && reviewed.length >= 2 && complete && contradictions.length === 0;
      const atLimit = st.round >= st.config.maxRounds;
      const noConflict = contradictions.length === 0;
      const explicitStop = result.continueDiscussion === false && typeof result.stopReason === 'string' && result.stopReason.trim();
      const decision = { ready: consensus || atLimit || noConflict || !!explicitStop, consensus, atLimit, complete, contradictions,
        stopReason: explicitStop ? result.stopReason : noConflict && !complete ? '尚有复核缺失，当前没有新的实质分歧' : '',
        focus: String(result.focus || contradictions.map((c) => c.point).join('；') || '核对当前条件下哪项建议证据更充分'),
        hostIntro: String(result.hostIntro || '还有一个关键分歧，请各方对照经验再核对一次。'),
        participantIds: Array.isArray(result.participantIds) ? result.participantIds : st.council.roles.map((r) => r.id) };
      st.discussionDecision = decision;
      return decision;
    };
    rt.buildConclusion = async () => {
      if (!live()) return base.buildConclusion();
      if (!st.discussionDecision?.ready) throw new Error('尚未完成讨论收束核对。');
      const summary = await host('conclusion');
      const verdicts = reviewStatus();
      const consensus = st.discussionDecision.consensus;
      if (![summary.title, summary.summary, summary.nextStep].every((text) => typeof text === 'string' && text.trim())) {
        throw new Error('最终建议未返回清楚的行动、理由和下一步。');
      }
      summary.badge = consensus ? '建议已明确 · 各方基本一致' : '主持建议 · 倾向证据更充分的一方';
      summary.mode = consensus ? 'consensus' : 'leaning';
      summary.campVerdicts = verdicts;
      const missing = verdicts.filter(v => !v.verified || !v.publiclyStated);
      if (missing.length) summary.caveat = `${missing.map(v => v.roleName).join('、')}缺少本轮复核，不能视为全体共识。`;
      if (!consensus && !summary.caveat) summary.caveat = st.discussionDecision.focus;
      if (verdicts.length < 2) summary.caveat = '目前仅一个阵营有足够独立经验，尚不足以完成多方比较。';
      st.activeAgent = 'idle'; emit('conclude'); return summary;
    };
  };
})();
