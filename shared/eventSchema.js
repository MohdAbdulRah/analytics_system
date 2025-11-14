const eventSchema = {
    site_id: { type: String, required: true },
    event_type: { type: String, required: true },
    path: { type: String, required: true },
    user_id: { type: String, required: true },
    timestamp: { type: String, required: true, validate: /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/ }
  };
  
  module.exports = eventSchema;