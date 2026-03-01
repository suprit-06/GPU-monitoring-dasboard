const { getGpuMetrics } = require('./src/lib/hardware-service');

async function testHardware() {
    console.log('--- Hardware Service Verification ---');
    try {
        const metrics = await getGpuMetrics();
        console.log('SUCCESS: Metrics fetched successfully');
        console.log(JSON.stringify(metrics, null, 2));

        if (metrics.utilization >= 0 && metrics.utilization <= 100) {
            console.log('CHECK: Utilization value is valid');
        } else {
            console.log('WARNING: Utilization value out of expected range');
        }
    } catch (error) {
        console.error('FAILURE: Error during verification', error);
    }
}

testHardware();
