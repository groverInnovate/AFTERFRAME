# AFTERFRAME

Imagine it’s December in Delhi. You’re recording your sister’s sangeet. Dadaji finally gets up to dance and someone walks right in front of your camera. Do you really want to go through everyone’s wedding videos just to find those eight seconds?

That’s why I built AFTERFRAME. You mark those seconds and share a link. Your friends pick videos on their phones and the app uses the sound both phones recorded to find the same moment locally. They preview the match and choose what to share. With editing permission, you can switch angles and keep your original audio.

For a videographer, this means finding the bride’s reaction to a speech without first collecting everyone’s footage.

I used API Gateway and Lambda to manage requests, DynamoDB to track permissions and private S3 storage for approved clips. A separate Lambda validates each clip. EventBridge schedules cleanup.

I used OpenAI Codex for development and testing, and OpenAI image generation for the pitch illustrations.
