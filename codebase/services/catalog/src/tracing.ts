import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc';
import { Resource } from '@opentelemetry/resources';
import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api';

// Surface internal OpenTelemetry OTLP connection errors to stdout
diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.DEBUG);

const serviceName = process.env.OTEL_SERVICE_NAME || 'devday-service';
const exporterUrl = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://jaeger:4317';

import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';

const sdk = new NodeSDK({
  resource: new Resource({
    'service.name': serviceName,
  }),
  spanProcessor: new BatchSpanProcessor(
    new OTLPTraceExporter({ url: exporterUrl }),
    {
      scheduledDelayMillis: 500, // Flush spans every 500ms instead of 5000ms
      maxExportBatchSize: 64,
    }
  ),
  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-fs': { enabled: false },
    }),
  ],
});

sdk.start();