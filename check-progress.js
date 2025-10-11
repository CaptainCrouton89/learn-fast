// Quick script to check progress data for debugging
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkProgress() {
  const courseId = 'a65ce98a-d4c4-4e29-a5ba-25fc6c5d7d1e';

  const { data, error } = await supabase
    .from('course_progress')
    .select('*')
    .eq('course_id', courseId)
    .single();

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log('\n=== COURSE PROGRESS ===');
  console.log('Phase:', data.current_phase);
  console.log('\n=== BACKGROUND KNOWLEDGE PROGRESS ===');
  console.log(JSON.stringify(data.background_knowledge_progress, null, 2));

  console.log('\n=== RECENT SESSION MEMORY (last 5) ===');
  const messages = data.session_memory?.messages || [];
  console.log(`Total messages: ${messages.length}`);
  messages.slice(-5).forEach((msg, i) => {
    console.log(`\nMessage ${i + 1}:`);
    console.log('  Role:', msg.role);
    console.log('  Type:', msg.messageType);
    console.log('  Target Term:', msg.targetBackgroundTerm);
    console.log('  Content:', msg.content?.substring(0, 100) + '...');
  });
}

checkProgress().then(() => process.exit(0));
