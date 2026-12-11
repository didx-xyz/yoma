using MediatR;
using Moq;
using Xunit;
using Yoma.Core.Domain.Core.Interfaces;
using Yoma.Core.Domain.Referral;
using Yoma.Core.Domain.Referral.Models;
using Yoma.Core.Domain.Referral.Services;
using Yoma.Core.Test.Referral.Builders;
using Yoma.Core.Test.Referral.Fixtures;

namespace Yoma.Core.Test.Referral.Services
{
  public class LinkMaintenanceServiceTests
  {
    [Fact]
    public async Task ExpireByProgramId_ClosesLinksWithoutBulkExpiringClaims()
    {
      var link = new ReferralLinkBuilder().Build();
      var pending = new ReferralLinkUsageBuilder().WithLinkId(link.Id).Build();
      var completed = new ReferralLinkUsageBuilder().WithLinkId(link.Id).WithStatus(ReferralLinkUsageStatus.Completed).Build();
      var links = new Mock<IRepositoryBatchedValueContainsWithNavigation<ReferralLink>>();
      links.Setup(r => r.Query()).Returns(new[] { link }.AsQueryable());
      var usages = new Mock<IRepositoryBatched<ReferralLinkUsage>>();
      usages.Setup(r => r.Query()).Returns(new[] { pending, completed }.AsQueryable());
      var strategy = new Mock<IExecutionStrategyService>();
      strategy.Setup(s => s.ExecuteInExecutionStrategyAsync(It.IsAny<Func<Task>>(), It.IsAny<bool>()))
        .Returns((Func<Task> action, bool _) => action());
      var service = new LinkMaintenanceService(MockLookupServices.CreateLinkStatusService().Object,
        MockLookupServices.CreateLinkUsageStatusService().Object, Mock.Of<IMediator>(), strategy.Object, links.Object, usages.Object);

      await service.ExpireByProgramId([link.ProgramId]);

      Assert.Equal(ReferralLinkStatus.Expired, link.Status);
      Assert.Equal(ReferralLinkUsageStatus.Pending, pending.Status);
      Assert.Equal(ReferralLinkUsageStatus.Completed, completed.Status);
      usages.Verify(r => r.Update(It.IsAny<ReferralLinkUsage>()), Times.Never);
      usages.Verify(r => r.Update(It.IsAny<List<ReferralLinkUsage>>()), Times.Never);
    }
  }
}
